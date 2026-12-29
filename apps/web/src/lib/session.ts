export type SessionPayload = {
  access_token: string;
  refresh_token?: string;
  user: { id: number; name: string; username: string; role: string };
};

export function saveSession(data: SessionPayload) {
  localStorage.setItem('token', data.access_token);
  if (data.refresh_token) localStorage.setItem('refresh_token', data.refresh_token);
  localStorage.setItem('user', JSON.stringify(data.user));
}

export function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('user');
}
