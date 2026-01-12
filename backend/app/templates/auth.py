verification_success_template ="""
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Verification Successful</title>
    {% if redirect_url %}
    <meta http-equiv="refresh" content="0; url={{ redirect_url }}">
    <script>
      window.location.replace({{ redirect_url|tojson }});
    </script>
    {% endif %}
    <style>
      body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 40px; }
      .card { max-width: 480px; margin: 0 auto; padding: 32px; background: #fff; border-radius: 12px; box-shadow: 0 12px 32px rgba(0,0,0,0.08); text-align: center; }
      h2 { margin-top: 0; color: #137333; }
      p { color: #333; line-height: 1.5; }
      a { color: #137333; }
    </style>
  </head>
  <body>
    <div class="card">
      <h2>Account verified</h2>
      {% if redirect_url %}
      <p>You are being redirected to your dashboard. If nothing happens, <a href="{{ redirect_url }}">continue here</a>.</p>
      {% else %}
      <p>Your account has been verified. You can now sign in.</p>
      {% endif %}
    </div>
  </body>
</html>
"""

verification_failure_template ="""
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Verification Failed</title>
    <style>
      body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 40px; }
      .card { max-width: 480px; margin: 0 auto; padding: 32px; background: #fff; border-radius: 12px; box-shadow: 0 12px 32px rgba(0,0,0,0.08); }
      h2 { margin-top: 0; color: #d93025; }
      p { color: #333; line-height: 1.5; }
    </style>
  </head>
  <body>
    <div class="card">
      <h2>Verification failed</h2>
      <p>{{ message }}</p>
    </div>
  </body>
</html>
"""

reset_password_template ="""
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Reset your password</title>
    <style>
      body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 0; }
      .container { display: flex; justify-content: center; align-items: center; min-height: 100vh; padding: 20px; }
      .card { width: 100%; max-width: 560px; background: #fff; border-radius: 16px; padding: 40px; box-shadow: 0 24px 48px rgba(0,0,0,0.12); }
      h1 { margin-top: 0; margin-bottom: 20px; font-size: 2rem; color: #202124; }
      p { color: #5f6368; line-height: 1.6; font-size: 1rem; }
      form { display: grid; gap: 20px; margin-top: 20px; }
      label { display: flex; flex-direction: column; gap: 8px; font-size: 0.95rem; color: #202124; }
      input[type="password"] { padding: 14px; border-radius: 10px; border: 1px solid #dadce0; font-size: 1.05rem; }
      input[type="password"]:focus { outline: none; border-color: #1a73e8; box-shadow: 0 0 0 3px rgba(26,115,232,0.16); }
      button { padding: 14px 18px; border: none; border-radius: 10px; background: #1a73e8; color: #fff; font-size: 1.05rem; cursor: pointer; transition: background 0.2s ease; }
      button:hover { background: #1558b0; }
      .alert { padding: 14px 18px; border-radius: 10px; margin-bottom: 20px; font-size: 0.95rem; }
      .alert.error { background: #fce8e6; color: #c5221f; }
      .alert.success { background: #e6f4ea; color: #0d652d; }
      .muted { font-size: 0.95rem; color: #5f6368; line-height: 1.6; }
      a { color: #1a73e8; text-decoration: none; }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="card">
        <h1>Reset your password</h1>
        <p class="muted">Choose a new password for your AI Meeting Monitor account.</p>
        {% if error_message %}
          <div class="alert error">{{ error_message }}</div>
        {% endif %}
        {% if success_message %}
          <div class="alert success">{{ success_message }}</div>
          <p class="muted" style="margin-top: 12px;">You can now <a href="/login">sign in</a> with your new password.</p>
        {% else %}
          <form method="post">
            <label>
              New password
              <input type="password" name="password" required autocomplete="new-password" minlength="8" />
            </label>
            <label>
              Confirm new password
              <input type="password" name="confirm" required autocomplete="new-password" minlength="8" />
            </label>
            <button type="submit">Update password</button>
          </form>
          <p class="muted">Need a new link? Request another from the <a href="/reset-password">forgot password</a> page.</p>
          {% if alternate_link %}
            <p class="muted" style="margin-top: 8px;">Prefer to reset inside the web app? <a href="{{ alternate_link }}">Open the app flow</a>.</p>
          {% endif %}
        {% endif %}
      </div>
    </div>
  </body>
</html>
"""

