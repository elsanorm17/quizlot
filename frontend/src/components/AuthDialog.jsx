import { useEffect, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { getAuthMode, logIn, registerAccount } from "../api.js";

export default function AuthDialog({ initialMode = "login", onClose, onAuthenticated }) {
  const [mode, setMode] = useState(initialMode);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const registering = mode === "register";

  useEffect(() => {
    getAuthMode().then((authMode) => {
      if (authMode.demo_mode) setDemoAccounts(authMode.demo_accounts || []);
    }).catch(() => {});
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const user = registering
        ? await registerAccount(username, email, password)
        : await logIn(identifier, password);
      onAuthenticated(user);
    } catch (requestError) {
      setError(requestError.message || "Could not complete your request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop auth-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="modal-close auth-close" type="button" aria-label="Close" onClick={onClose}><X size={17} /></button>
        <div className="brand auth-brand"><span className="brand-mark">q</span><span>quizlot<span className="brand-dot">.</span></span></div>
        <div className="eyebrow">YOUR STUDY JOURNEY</div>
        <h2 id="auth-title">{registering ? "Create your account" : "Welcome back"}</h2>
        <p className="auth-subtitle">{registering ? "Join the community and keep your progress." : "Log in to create sets, challenge friends, and more."}</p>
        <div className="auth-tabs" role="tablist" aria-label="Account options">
          <button type="button" role="tab" aria-selected={!registering} className={!registering ? "selected" : ""} onClick={() => { setMode("login"); setError(""); }}>Log in</button>
          <button type="button" role="tab" aria-selected={registering} className={registering ? "selected" : ""} onClick={() => { setMode("register"); setError(""); }}>Create account</button>
        </div>
        {demoAccounts.length > 0 && <div className="demo-accounts">
          <strong>Temporary demo accounts</strong>
          <p>Choose an account to fill the login form.</p>
          {demoAccounts.map((account) => <button key={account.username} type="button" onClick={() => {
            setMode("login");
            setIdentifier(account.username);
            setPassword(account.password);
            setError("");
          }}><span>@{account.username}</span><small>{account.password}</small></button>)}
        </div>}
        <form className="auth-form" onSubmit={submit}>
          {registering ? <>
            <label htmlFor="auth-username">Username</label>
            <input id="auth-username" autoComplete="username" required minLength="3" maxLength="40" pattern="[A-Za-z0-9_]+" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="e.g. curious_learner" />
            <label htmlFor="auth-email">Email</label>
            <input id="auth-email" type="email" autoComplete="email" required maxLength="254" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
          </> : <>
            <label htmlFor="auth-identifier">Username or email</label>
            <input id="auth-identifier" autoComplete="username" required value={identifier} onChange={(event) => setIdentifier(event.target.value)} placeholder="Your username or email" />
          </>}
          <label htmlFor="auth-password">Password</label>
          <input id="auth-password" type="password" autoComplete={registering ? "new-password" : "current-password"} required minLength={registering ? 8 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={registering ? "At least 8 characters" : "Your password"} />
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="primary-action auth-submit" type="submit" disabled={busy}>
            {busy ? "Please wait…" : registering ? "Create account" : "Log in"}<ArrowRight size={16} />
          </button>
        </form>
        <p className="auth-footnote">{demoAccounts.length > 0 ? "Demo accounts and newly created demo accounts are temporary and reset when the API restarts." : "Explore and study sets without an account. Sign in when you're ready to join in."}</p>
      </section>
    </div>
  );
}