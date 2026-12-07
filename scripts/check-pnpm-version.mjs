const userAgent = process.env.npm_config_user_agent ?? '';
const match = /^pnpm\/(\d+)\.(\d+)\.(\d+)/.exec(userAgent);

if (!match) {
  console.error('This project must be installed with pnpm 9.15.9.');
  process.exit(1);
}

const [, major, minor, patch] = match;
if (major !== '9' || minor !== '15' || patch !== '9') {
  console.error(
    `Unsupported pnpm version ${major}.${minor}.${patch}; use pnpm 9.15.9.`
  );
  process.exit(1);
}
