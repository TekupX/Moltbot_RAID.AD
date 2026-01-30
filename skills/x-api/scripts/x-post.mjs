#!/usr/bin/env node
import { TwitterApi } from 'twitter-api-v2';
import { readFileSync, existsSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

/* ---------- READ STDIN (CHAT MODE) ---------- */
function readStdin() {
  try {
    return readFileSync(0, 'utf8').trim();
  } catch {
    return '';
  }
}

/* ---------- LOAD CREDS ---------- */
function loadCredentials() {
  if (process.env.X_API_KEY && process.env.X_ACCESS_TOKEN) {
    return {
      consumerKey: process.env.X_API_KEY,
      consumerSecret: process.env.X_API_SECRET,
      accessToken: process.env.X_ACCESS_TOKEN,
      accessTokenSecret: process.env.X_ACCESS_SECRET,
    };
  }

  const configPaths = [
    join(homedir(), '.clawdbot', 'secrets', 'x-api.json'),
    join(process.cwd(), '.x-api.json'),
  ];

  for (const p of configPaths) {
    if (existsSync(p)) {
      return JSON.parse(readFileSync(p, 'utf8'));
    }
  }
  return null;
}

const credentials = loadCredentials();
if (!credentials) {
  console.log(JSON.stringify({ type: 'chat', text: '❌ Missing X API credentials' }));
  process.exit(0);
}

/* ---------- PARSE INPUT ---------- */
let text = '';
let replyToId = null;
const stdin = readStdin();

if (stdin) {
  try {
    const payload = JSON.parse(stdin);
    text = payload.text || payload.input || '';
    // Hỗ trợ cả hai cách đặt tên biến
    replyToId = payload.replyTo || payload.in_reply_to_tweet_id || null;
  } catch {
    text = stdin;
  }
}

// CLI fallback: x-api post "nội dung" "tweet_id_neu_co"
if (!text) {
  text = process.argv[2];
  replyToId = process.argv[3] || null;
}

if (!text) {
  console.log(JSON.stringify({ type: 'chat', text: '❌ No tweet text provided' }));
  process.exit(0);
}

/* ---------- POST / REPLY ---------- */
try {
  const client = new TwitterApi({
    appKey: credentials.consumerKey,
    appSecret: credentials.consumerSecret,
    accessToken: credentials.accessToken,
    accessSecret: credentials.accessTokenSecret,
  });

  const tweetOptions = {};
  if (replyToId && replyToId !== "null" && replyToId !== "") {
    tweetOptions.reply = { in_reply_to_tweet_id: replyToId };
  }

  const { data } = await client.v2.tweet(text, tweetOptions);

  const prefix = replyToId ? '✅ Reply posted' : '✅ Tweet posted';
  console.log(JSON.stringify({
    type: 'chat',
    text: `${prefix}\nhttps://x.com/i/status/${data.id}`
  }));
} catch (err) {
  console.log(JSON.stringify({
    type: 'chat',
    text: `❌ Failed to post\n${err.message}`
  }));
}