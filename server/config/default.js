// Server configuration
export const serverConfig = {
  port: process.env.PORT || 3002,
  host: process.env.HOST || 'localhost',
  // Periodic snapshot interval for recording (ms)
  snapshotInterval: parseInt(process.env.SNAPSHOT_INTERVAL || '5000', 10),
};
