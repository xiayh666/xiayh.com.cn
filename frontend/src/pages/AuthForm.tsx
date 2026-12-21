import { paths } from "../paths";
import { Link } from "react-router-dom";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import styles from "./AdminPage.module.css";

export function AuthForm({ registerPage }: { registerPage?: boolean }) {
  const client = useQueryClient();
  const [inlineRegister, setRegister] = useState(false);
  const register = registerPage ?? inlineRegister;
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const login = useMutation({
    mutationFn: () => api.login(username.trim(), password, register),
    onSuccess: async () => {
      setPassword("");
      await client.invalidateQueries({ queryKey: ["session"] });
    },
  });
  return (
    <form className={styles.loginPanel} onSubmit={(event) => {
      event.preventDefault();
      if (!login.isPending) login.mutate();
    }}>
      <strong>{register ? "Create account" : "Welcome back."}</strong>
      <label>Username
        <input required autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} />
      </label>
      <label>Password
        <input required type="password" autoComplete={register ? "new-password" : "current-password"} minLength={register ? 8 : 1}
          placeholder={register ? "At least 8 characters" : ""} value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      {login.error && <span role="alert" className={styles.errorMessage}>{login.error.message}</span>}
      <button disabled={login.isPending || !username.trim() || !password}>{login.isPending ? "Please wait…" : register ? "Register" : "Login"}</button>
      {registerPage !== undefined ? <Link to={register ? paths.login : paths.register}>{register ? "Back to login" : "Create account"}</Link> :
      <button type="button" disabled={login.isPending} onClick={() => {
        setRegister(!register);
        setPassword("");
        login.reset();
      }}>{register ? "Back to login" : "Create account"}</button>}
    </form>
  );
}
