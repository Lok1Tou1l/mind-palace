use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use rand::{rngs::OsRng, RngCore};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::{ErrorKind, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::time::{Duration, Instant};
use subtle::ConstantTimeEq;
use url::{form_urlencoded, Url};

const GOOGLE_AUTH_ENDPOINT: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT: &str = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_ENDPOINT: &str = "https://openidconnect.googleapis.com/v1/userinfo";
const DRIVE_SCOPES: &str = "openid email profile https://www.googleapis.com/auth/drive.file";
const CALLBACK_TIMEOUT: Duration = Duration::from_secs(180);
const MAX_REQUEST_BYTES: usize = 8192;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopAuthResult {
    pub access_token: String,
    pub expires_in: Option<u64>,
    pub uid: String,
    pub email: Option<String>,
    pub display_name: Option<String>,
    pub photo_url: Option<String>,
}

#[derive(Debug, Deserialize)]
struct TokenResponse {
    access_token: Option<String>,
    expires_in: Option<u64>,
    error: Option<String>,
    error_description: Option<String>,
}

#[derive(Debug, Deserialize)]
struct UserInfoResponse {
    sub: Option<String>,
    email: Option<String>,
    name: Option<String>,
    picture: Option<String>,
}

enum CallbackOutcome {
    Code(String),
    OAuthError(String),
    Ignored,
}

fn random_url_safe_token(num_bytes: usize) -> String {
    let mut buf = vec![0u8; num_bytes];
    OsRng.fill_bytes(&mut buf);
    URL_SAFE_NO_PAD.encode(buf)
}

fn compute_code_challenge(verifier: &str) -> String {
    let digest = Sha256::digest(verifier.as_bytes());
    URL_SAFE_NO_PAD.encode(digest)
}

fn write_http_response(stream: &mut TcpStream, status: &str, body_html: &str) {
    let response = format!(
        "HTTP/1.1 {status}\r\n\
         Content-Type: text/html; charset=utf-8\r\n\
         Content-Length: {}\r\n\
         Cache-Control: no-store\r\n\
         X-Content-Type-Options: nosniff\r\n\
         Connection: close\r\n\
         \r\n\
         {body_html}",
        body_html.len()
    );
    let _ = stream.write_all(response.as_bytes());
    let _ = stream.flush();
}

fn static_result_html(title: &str, message: &str) -> String {
    format!(
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">\
         <title>{title}</title>\
         <style>body{{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;\
         background:#17131F;color:#F0E8DC;font-family:system-ui,-apple-system,sans-serif;padding:24px}}\
         main{{max-width:440px;background:#211B2A;border:1px solid #393041;border-radius:12px;padding:32px;text-align:center}}\
         h1{{font-size:22px;font-weight:500;margin:0 0 12px}}p{{font-size:14px;line-height:1.6;color:#A79CAB;margin:0}}</style>\
         </head><body><main><h1>{title}</h1><p>{message}</p></main></body></html>"
    )
}

fn handle_callback_connection(mut stream: TcpStream, expected_state: &str) -> CallbackOutcome {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
    let mut buffer = [0u8; MAX_REQUEST_BYTES];
    let bytes_read = match stream.read(&mut buffer) {
        Ok(n) if n > 0 => n,
        _ => return CallbackOutcome::Ignored,
    };

    let request = String::from_utf8_lossy(&buffer[..bytes_read]);
    let request_line = match request.lines().next() {
        Some(line) => line,
        None => return CallbackOutcome::Ignored,
    };

    let mut parts = request_line.split_whitespace();
    let method = parts.next().unwrap_or("");
    let target = parts.next().unwrap_or("");

    if method != "GET" || !target.starts_with("/callback") {
        let html = static_result_html("Not found", "This local sign-in listener only handles /callback.");
        write_http_response(&mut stream, "404 Not Found", &html);
        return CallbackOutcome::Ignored;
    }

    let parsed = match Url::parse(&format!("http://127.0.0.1{}", target)) {
        Ok(u) if u.path() == "/callback" => u,
        _ => {
            let html = static_result_html("Invalid request", "Please return to Writer's Mind Palace and try again.");
            write_http_response(&mut stream, "400 Bad Request", &html);
            return CallbackOutcome::OAuthError("Invalid OAuth callback URL.".to_string());
        }
    };

    let mut code: Option<String> = None;
    let mut received_state: Option<String> = None;
    let mut oauth_error: Option<String> = None;

    for (key, val) in parsed.query_pairs() {
        match key.as_ref() {
            "code" => code = Some(val.into_owned()),
            "state" => received_state = Some(val.into_owned()),
            "error" => oauth_error = Some(val.into_owned()),
            _ => {}
        }
    }

    let state_ok = received_state
        .as_deref()
        .map(|s| s.as_bytes().ct_eq(expected_state.as_bytes()).into())
        .unwrap_or(false);

    if !state_ok {
        let html = static_result_html(
            "Sign-in verification failed",
            "Security verification did not match. Close this tab and try connecting Google Drive again.",
        );
        write_http_response(&mut stream, "400 Bad Request", &html);
        return CallbackOutcome::OAuthError("OAuth state verification failed. Please try again.".to_string());
    }

    if let Some(err_code) = oauth_error {
        let html = static_result_html(
            "Sign-in cancelled",
            "Google Drive was not connected. You can close this tab and return to Writer's Mind Palace.",
        );
        write_http_response(&mut stream, "200 OK", &html);
        return CallbackOutcome::OAuthError(if err_code == "access_denied" {
            "Google Drive access was cancelled.".to_string()
        } else {
            "Google sign-in did not complete. Please try again.".to_string()
        });
    }

    match code {
        Some(auth_code) if !auth_code.is_empty() => {
            let html = static_result_html(
                "Google Drive connected",
                "You can close this browser tab and return to Writer's Mind Palace.",
            );
            write_http_response(&mut stream, "200 OK", &html);
            CallbackOutcome::Code(auth_code)
        }
        _ => {
            let html = static_result_html(
                "Sign-in incomplete",
                "No authorization code was received. Close this tab and try again in Writer's Mind Palace.",
            );
            write_http_response(&mut stream, "400 Bad Request", &html);
            CallbackOutcome::OAuthError("Missing authorization code from Google.".to_string())
        }
    }
}

fn wait_for_oauth_callback(listener: TcpListener, expected_state: String) -> Result<String, String> {
    listener
        .set_nonblocking(true)
        .map_err(|_| "Could not configure local sign-in listener.".to_string())?;

    let deadline = Instant::now() + CALLBACK_TIMEOUT;

    loop {
        if Instant::now() >= deadline {
            return Err("Timed out waiting for Google sign-in in your browser. Please try again.".to_string());
        }

        match listener.accept() {
            Ok((stream, _addr)) => match handle_callback_connection(stream, &expected_state) {
                CallbackOutcome::Code(code) => return Ok(code),
                CallbackOutcome::OAuthError(msg) => return Err(msg),
                CallbackOutcome::Ignored => continue,
            },
            Err(err) if err.kind() == ErrorKind::WouldBlock => {
                std::thread::sleep(Duration::from_millis(50));
            }
            Err(_) => return Err("Local sign-in listener failed unexpectedly.".to_string()),
        }
    }
}

fn resolve_client_id(provided: Option<String>) -> Result<String, String> {
    if let Ok(val) = std::env::var("GOOGLE_DESKTOP_CLIENT_ID") {
        let trimmed = val.trim();
        if !trimmed.is_empty() {
            return Ok(trimmed.to_string());
        }
    }
    if let Some(val) = provided {
        let trimmed = val.trim();
        if !trimmed.is_empty() {
            return Ok(trimmed.to_string());
        }
    }
    Err(
        "Desktop Google Drive sign-in is not configured yet. Create a Desktop OAuth Client ID in Google Cloud Console and set VITE_GOOGLE_DESKTOP_CLIENT_ID (and GOOGLE_DESKTOP_CLIENT_SECRET if required), or click \"Work offline\" to write locally."
            .to_string(),
    )
}

#[tauri::command]
pub async fn google_drive_sign_in_desktop(client_id: Option<String>) -> Result<DesktopAuthResult, String> {
    let resolved_client_id = resolve_client_id(client_id)?;
    let client_secret = std::env::var("GOOGLE_DESKTOP_CLIENT_SECRET")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    // Bind strictly to IPv4 loopback on an OS-assigned ephemeral port.
    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|_| "Could not start local sign-in callback listener on 127.0.0.1.".to_string())?;
    let port = listener
        .local_addr()
        .map_err(|_| "Could not determine local callback port.".to_string())?
        .port();
    let redirect_uri = format!("http://127.0.0.1:{port}/callback");

    let state = random_url_safe_token(32);
    let code_verifier = random_url_safe_token(32);
    let code_challenge = compute_code_challenge(&code_verifier);

    let mut auth_url = Url::parse(GOOGLE_AUTH_ENDPOINT)
        .map_err(|_| "Could not construct Google authorization URL.".to_string())?;
    auth_url
        .query_pairs_mut()
        .append_pair("client_id", &resolved_client_id)
        .append_pair("redirect_uri", &redirect_uri)
        .append_pair("response_type", "code")
        .append_pair("scope", DRIVE_SCOPES)
        .append_pair("code_challenge", &code_challenge)
        .append_pair("code_challenge_method", "S256")
        .append_pair("state", &state)
        .append_pair("prompt", "select_account")
        .append_pair("access_type", "online");

    // Open strictly Google's OAuth authorization URL in the system default browser.
    tauri_plugin_opener::open_url(auth_url.as_str(), None::<&str>)
        .map_err(|_| "Could not open your default browser for Google sign-in.".to_string())?;

    let expected_state = state.clone();
    let auth_code = tauri::async_runtime::spawn_blocking(move || wait_for_oauth_callback(listener, expected_state))
        .await
        .map_err(|_| "Sign-in callback task interrupted.".to_string())??;

    // Exchange authorization code + PKCE verifier directly over HTTPS with Google.
    let mut form = form_urlencoded::Serializer::new(String::new());
    form.append_pair("code", &auth_code)
        .append_pair("client_id", &resolved_client_id)
        .append_pair("code_verifier", &code_verifier)
        .append_pair("redirect_uri", &redirect_uri)
        .append_pair("grant_type", "authorization_code");
    if let Some(secret) = &client_secret {
        form.append_pair("client_secret", secret);
    }
    let body = form.finish();

    let http = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|_| "Could not create HTTP client.".to_string())?;

    let token_res = http
        .post(GOOGLE_TOKEN_ENDPOINT)
        .header("Content-Type", "application/x-www-form-urlencoded")
        .body(body)
        .send()
        .await
        .map_err(|_| "Could not reach Google to finish sign-in. Check your internet connection.".to_string())?;

    let token_status = token_res.status();
    let token_payload: TokenResponse = token_res
        .json()
        .await
        .map_err(|_| "Received an invalid token response from Google.".to_string())?;

    if !token_status.is_success() {
        let reason = token_payload
            .error_description
            .or(token_payload.error)
            .unwrap_or_else(|| "Google rejected the sign-in request.".to_string());
        return Err(reason);
    }

    let access_token = token_payload
        .access_token
        .filter(|t| !t.is_empty())
        .ok_or_else(|| "Google did not return a Drive access token.".to_string())?;

    // Fetch minimal profile details for display (non-fatal if unavailable).
    let profile = match http
        .get(GOOGLE_USERINFO_ENDPOINT)
        .bearer_auth(&access_token)
        .send()
        .await
    {
        Ok(res) if res.status().is_success() => res.json::<UserInfoResponse>().await.ok(),
        _ => None,
    };

    let uid = profile
        .as_ref()
        .and_then(|p| p.sub.clone())
        .unwrap_or_else(|| "desktop_google_user".to_string());

    Ok(DesktopAuthResult {
        access_token,
        expires_in: token_payload.expires_in,
        uid,
        email: profile.as_ref().and_then(|p| p.email.clone()),
        display_name: profile.as_ref().and_then(|p| p.name.clone()),
        photo_url: profile.as_ref().and_then(|p| p.picture.clone()),
    })
}
