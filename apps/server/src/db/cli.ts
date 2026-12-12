import { readConfig } from '../config.js';
import { openDatabase } from './database.js';
import { migrate } from './migrate.js';
import { seedDemo } from './seed.js';

try {
  const command = process.argv[2];
  if (command !== 'migrate' && command !== 'seed:demo') throw new Error('Lệnh phải là migrate hoặc seed:demo.');
  const config = readConfig();
  // Check before opening a file so a mistyped command never touches a real database.
  if (command === 'seed:demo' && config.environment !== 'demo') throw new Error('seed:demo yêu cầu GAME_ENV=demo. Chưa mở cơ sở dữ liệu.');
  const db = openDatabase(config.databasePath);
  try {
    const applied = migrate(db);
    console.log(`Migration mới áp dụng: ${applied}. Môi trường: ${config.environment}.`);
    if (command === 'seed:demo') console.log(seedDemo(db, config) ? 'Đã tạo dữ liệu demo.' : 'Dữ liệu demo đã tồn tại, giữ nguyên.');
  } finally { db.close(); }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Không thể chuẩn bị cơ sở dữ liệu.');
  process.exitCode = 1;
}
