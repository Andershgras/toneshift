// Loads variables from a .env file if one exists. A system environment variable
// (for example ANTHROPIC_API_KEY set in Windows) also works, and takes precedence.
// This module must be imported before anything that reads process.env.
try {
  process.loadEnvFile();
} catch {
  // No .env file: rely on the system environment.
}
