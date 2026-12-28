export default () => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  database: {
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: parseInt(process.env.DB_PORT ?? '5432', 10),
    user: process.env.DB_USER ?? 'macos',
    password: process.env.DB_PASSWORD ?? '',
    name: process.env.DB_NAME ?? 'retailpoint',
  },
  jwt: { secret: process.env.JWT_SECRET ?? 'dev-secret-change-me' },
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
});
