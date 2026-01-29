#!/usr/bin/env node
/**
 * Entry point for the MCP Browser Bridge Forwarding Server.
 * Forwards Claude Code browser commands to Browserbase.
 *
 * Environment Variables:
 *   BROWSERBASE_API_KEY    - Your Browserbase API key
 *   BROWSERBASE_PROJECT_ID - Your Browserbase project ID
 *   MCP_SOCKET_PATH        - Override the socket path (optional)
 *
 * Usage:
 *   export BROWSERBASE_API_KEY="your-api-key"
 *   export BROWSERBASE_PROJECT_ID="your-project-id"
 *   node index.js
 */

import os from 'node:os';
import fs from 'node:fs';
import Browserbase from '@browserbasehq/sdk';
import { ForwardingServer } from './forwarding-server.js';

async function killExistingSessions(apiKey, projectId) {
  const bb = new Browserbase({ apiKey });
  try {
    const sessions = await bb.sessions.list({ status: 'RUNNING' });
    if (sessions.length > 0) {
      console.log(`Killing ${sessions.length} existing Browserbase session(s)...`);
      for (const s of sessions) {
        await bb.sessions.update(s.id, { status: 'REQUEST_RELEASE', projectId });
      }
      console.log('Done');
    }
  } catch (err) {
    console.warn('Warning: Failed to clean up existing sessions:', err.message);
  }
}

function getDefaultSocketPath() {                                                               
  const tmpdir = '/tmp';                                                                        
  const logname = process.env.USER || os.userInfo().username;                                   
  const socket_dir = `${tmpdir.replace(/\/$/, '')}/claude-mcp-browser-bridge-${logname}`;       
  // find the latest .sock file in the directory
  console.log('Looking for existing socket files in', socket_dir);                          
  try {                                                                                         
    for (const file of fs.readdirSync(socket_dir).sort().reverse()) {                           
      if (file.endsWith('.sock')) {                                                             
        return `${socket_dir}/${file}`;                                                         
      }                                                                                         
    }                                                                                           
  } catch (err) {                                                                               
    // directory doesn't exist                                                                  
  }                                                                                             
  fs.mkdirSync(socket_dir, { recursive: true });                                                
  const socket_file = `${socket_dir}/3.sock`;                                  
  fs.closeSync(fs.openSync(socket_file, 'w'));                                                  
  return socket_file;                                                                           
}

async function main() {
  // Check environment variables
  const apiKey = process.env.BROWSERBASE_API_KEY;
  const projectId = process.env.BROWSERBASE_PROJECT_ID;

  if (!apiKey) {
    console.error('Error: BROWSERBASE_API_KEY environment variable not set');
    process.exit(1);
  }

  if (!projectId) {
    console.error('Error: BROWSERBASE_PROJECT_ID environment variable not set');
    process.exit(1);
  }

  // Get socket path
  const socketPath = process.env.MCP_SOCKET_PATH || getDefaultSocketPath();

  // Kill any existing Browserbase sessions
  await killExistingSessions(apiKey, projectId);

  console.log('Starting MCP Browser Bridge Forwarding Server');
  console.log(`  Socket: ${socketPath}`);
  console.log(`  Project: ${projectId}`);
  console.log();

  const server = new ForwardingServer(socketPath);

  // Handle shutdown signals
  const shutdown = async () => {
    console.log('\nShutting down...');
    await server.stop();
    console.log('Server stopped');
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  try {
    await server.start();

    // Keep the process running
    await new Promise(() => {});
  } catch (err) {
    console.error('Server error:', err);
    await server.stop();
    process.exit(1);
  }
}

main();
