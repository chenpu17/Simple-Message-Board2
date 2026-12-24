use actix_web::{middleware, web, App, HttpServer};
use clap::Parser;
use message_board::cli::{Cli, Commands};
use message_board::config;
use message_board::daemon::{
    print_already_running, print_logs, print_start_failure, print_start_success, print_status,
    print_stop_success, DaemonManager,
};
use message_board::db::Repository;
use message_board::handlers;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use tracing_subscriber::EnvFilter;

/// Get the current executable path
fn get_current_exe() -> std::io::Result<PathBuf> {
    std::env::current_exe()
}

/// Format bind address with proper IPv6 handling
/// IPv6 addresses need brackets (e.g., [::1]:8080)
fn format_bind_address(host: &str, port: u16) -> String {
    if host.contains(':') && !host.starts_with('[') {
        format!("[{}]:{}", host, port)
    } else {
        format!("{}:{}", host, port)
    }
}

/// Check if binding to all interfaces and warn user
fn check_bind_security(host: &str) {
    if host == "0.0.0.0" || host == "::" {
        println!("Warning: Binding to all network interfaces ({}).", host);
        println!("         Ensure proper firewall rules are in place.");
        if config::admin_token().is_none() {
            println!("         Tip: Set ADMIN_TOKEN to protect edit/pin/delete/import actions.");
        }
        println!();
    }
}

/// Run the server (called from daemon or foreground mode)
async fn run_server(host: String, port: u16, data_dir: PathBuf) -> std::io::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::from_default_env())
        .init();

    let database_url = std::env::var("DATABASE_URL")
        .unwrap_or_else(|_| format!("sqlite:{}?mode=rwc", data_dir.join("messages.db").display()));

    if let Err(e) = std::fs::create_dir_all(&data_dir) {
        tracing::error!("Failed to create data directory: {}", e);
    }

    let repo = match Repository::new(&database_url).await {
        Ok(r) => r,
        Err(e) => {
            tracing::error!("Failed to connect to database: {}", e);
            std::process::exit(1);
        }
    };

    let bind_addr = format_bind_address(&host, port);
    tracing::info!("Server starting at http://{}", bind_addr);

    HttpServer::new(move || {
        App::new()
            .wrap(
                middleware::DefaultHeaders::new()
                    .add(("X-Content-Type-Options", "nosniff"))
                    .add(("X-Frame-Options", "SAMEORIGIN"))
                    .add(("Referrer-Policy", "strict-origin-when-cross-origin")),
            )
            .app_data(web::FormConfig::default().limit(config::MAX_FORM_PAYLOAD_SIZE))
            .app_data(web::JsonConfig::default().limit(config::MAX_API_JSON_PAYLOAD_SIZE))
            .app_data(web::Data::new(repo.clone()))
            .route("/", web::get().to(handlers::home))
            .route("/dashboard", web::get().to(handlers::dashboard))
            .route("/health", web::get().to(handlers::api_health))
            .route("/submit", web::post().to(handlers::submit_message))
            .route("/edit", web::post().to(handlers::edit_message))
            .route("/pin", web::post().to(handlers::pin_message))
            .route("/delete", web::post().to(handlers::delete_message))
            .route("/reply", web::post().to(handlers::submit_reply))
            .route("/delete-reply", web::post().to(handlers::delete_reply))
            .route("/api/messages", web::get().to(handlers::api_messages))
            .route("/api/tags", web::get().to(handlers::api_tags))
            .route("/api/export", web::get().to(handlers::api_export))
            .route("/api/import", web::post().to(handlers::api_import))
            .route(
                "/api/admin/status",
                web::get().to(handlers::api_admin_status),
            )
            .route(
                "/api/admin/verify",
                web::post().to(handlers::api_admin_verify),
            )
            .route(
                "/api/admin/logout",
                web::post().to(handlers::api_admin_logout),
            )
            .route(
                "/static/{filename:.*}",
                web::get().to(handlers::serve_static_asset),
            )
    })
    .bind(&bind_addr)?
    .run()
    .await
}

/// Start the daemon (spawn background process)
fn start_daemon(
    host: String,
    port: u16,
    data_dir: PathBuf,
    daemon: &DaemonManager,
) -> std::io::Result<()> {
    if let Some(pid) = daemon.read_pid()? {
        print_already_running(pid, &host, port);
        return Ok(());
    }

    daemon.ensure_data_dir()?;

    let exe = get_current_exe()?;

    #[cfg(unix)]
    {
        let log_file = daemon.log_file();
        let log = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(&log_file)?;

        let mut cmd = Command::new(&exe);
        cmd.arg("start")
            .arg("--host")
            .arg(&host)
            .arg("--port")
            .arg(port.to_string())
            .arg("--data-dir")
            .arg(&data_dir)
            .arg("--foreground")
            .stdin(Stdio::null())
            .stdout(log.try_clone()?)
            .stderr(log);

        if std::env::var("DATABASE_URL").is_ok() {
            for (key, value) in std::env::vars() {
                if key == "DATABASE_URL"
                    || key == "HOST"
                    || key == "PORT"
                    || key == "DATA_DIR"
                    || key == "ADMIN_TOKEN"
                {
                    cmd.env(key, value);
                }
            }
        } else {
            cmd.env(
                "DATABASE_URL",
                format!("sqlite:{}?mode=rwc", data_dir.join("messages.db").display()),
            );
            if let Ok(token) = std::env::var("ADMIN_TOKEN") {
                cmd.env("ADMIN_TOKEN", token);
            }
        }

        let child = cmd.spawn()?;
        let pid = child.id();

        let ready = daemon.wait_for_process_ready(pid, &host, port, 5000);

        if ready {
            daemon.write_pid(pid)?;
            print_start_success(pid, &host, port, &data_dir, &daemon.log_file());
        } else if daemon.is_process_running(pid) {
            daemon.write_pid(pid)?;
            println!(
                "Warning: Process started but not responding on port {} yet.",
                port
            );
            println!(
                "Check the log file for details: {}",
                daemon.log_file().display()
            );
            print_start_success(pid, &host, port, &data_dir, &daemon.log_file());
        } else {
            print_start_failure(&daemon.log_file());
            return Err(std::io::Error::other("Process failed to start"));
        }
    }

    #[cfg(windows)]
    {
        println!("Note: Daemon mode on Windows runs in the current console.");
        println!("Use Ctrl+C to stop the service.");
        println!();
        run_server_blocking(host, port, data_dir)?;
    }

    Ok(())
}

/// Run the server in blocking mode
fn run_server_blocking(host: String, port: u16, data_dir: PathBuf) -> std::io::Result<()> {
    let rt = tokio::runtime::Runtime::new()?;
    rt.block_on(run_server(host, port, data_dir))
}

fn main() -> std::io::Result<()> {
    let cli = Cli::parse();
    let command = cli.get_command();
    let host = cli.get_host();
    let port = cli.get_port();
    let data_dir = cli.get_data_dir();
    let foreground = cli.get_foreground();

    let daemon = DaemonManager::new(data_dir.clone());

    match command {
        Commands::Start { .. } => {
            check_bind_security(&host);
            if foreground {
                println!("Starting message board on {}:{}...", host, port);
                println!("Data directory: {}", data_dir.display());
                println!("Access at http://{}:{}", host, port);
                println!();
                run_server_blocking(host, port, data_dir)?;
            } else {
                start_daemon(host, port, data_dir, &daemon)?;
            }
        }
        Commands::Stop { .. } => match daemon.read_pid()? {
            Some(pid) => {
                if daemon.stop()? {
                    print_stop_success(pid);
                } else {
                    println!("Failed to stop message board");
                    std::process::exit(1);
                }
            }
            None => {
                println!("Message board is not running");
            }
        },
        Commands::Restart { .. } => {
            if let Some(pid) = daemon.read_pid()? {
                println!("Stopping existing instance...");
                if daemon.stop()? {
                    println!("Stopped (PID: {})", pid);
                }
                std::thread::sleep(std::time::Duration::from_secs(1));
            }

            println!("Starting new instance...");
            check_bind_security(&host);
            if foreground {
                println!("Starting message board on {}:{}...", host, port);
                println!("Data directory: {}", data_dir.display());
                println!("Access at http://{}:{}", host, port);
                println!();
                run_server_blocking(host, port, data_dir)?;
            } else {
                start_daemon(host, port, data_dir, &daemon)?;
            }
        }
        Commands::Status { .. } => {
            print_status(&daemon);
        }
        Commands::Logs { lines, .. } => {
            print_logs(&daemon, lines);
        }
        Commands::Version => {
            println!("simple-message-board v{}", config::VERSION);
        }
    }

    Ok(())
}
