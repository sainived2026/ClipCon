module.exports = {
  apps: [
    {
      name: "clipcon-backend",
      script: "/home/ubuntu/NexClip/venv/bin/uvicorn",
      args: "app.main:app --host 0.0.0.0 --port 8000",
      cwd: "/home/ubuntu/NexClip/backend",
      interpreter: "none",
      env: {
        APP_ENV: "production",
        HOME: "/home/ubuntu",
        PATH: "/home/ubuntu/.deno/bin:/home/ubuntu/NexClip/venv/bin:/usr/local/bin:/usr/bin:/bin",
        VIRTUAL_ENV: "/home/ubuntu/NexClip/venv",
      }
    },
    {
      name: "clipcon-celery",
      script: "/home/ubuntu/NexClip/venv/bin/celery",
      args: "-A app.workers.celery_app worker --loglevel=info --concurrency=4 -Q video,captions,nexearch,celery",
      cwd: "/home/ubuntu/NexClip/backend",
      interpreter: "none",
      env: {
        APP_ENV: "production",
        HOME: "/home/ubuntu",
        // Deno must be on PATH so yt-dlp auto-detects it for nsig solving
        PATH: "/home/ubuntu/.deno/bin:/home/ubuntu/NexClip/venv/bin:/usr/local/bin:/usr/bin:/bin",
        VIRTUAL_ENV: "/home/ubuntu/NexClip/venv",
        // Remove PM2's IPC fd — deno/node crash if they inherit NODE_CHANNEL_FD
        NODE_CHANNEL_FD: "",
      }
    },
    {
      name: "clipcon-nex-agent",
      script: "/home/ubuntu/NexClip/venv/bin/python",
      args: "server.py",
      cwd: "/home/ubuntu/NexClip/nex_agent",
      interpreter: "none",
      env: {
        APP_ENV: "production",
        HOME: "/home/ubuntu",
        PATH: "/home/ubuntu/.deno/bin:/home/ubuntu/NexClip/venv/bin:/usr/local/bin:/usr/bin:/bin",
        VIRTUAL_ENV: "/home/ubuntu/NexClip/venv",
      }
    },
    {
      name: "clipcon-nexearch",
      script: "/home/ubuntu/NexClip/venv/bin/uvicorn",
      args: "nexearch.main:app --host 0.0.0.0 --port 8002",
      cwd: "/home/ubuntu/NexClip",
      interpreter: "none",
      env: {
        APP_ENV: "production",
        HOME: "/home/ubuntu",
        PATH: "/home/ubuntu/.deno/bin:/home/ubuntu/NexClip/venv/bin:/usr/local/bin:/usr/bin:/bin",
        VIRTUAL_ENV: "/home/ubuntu/NexClip/venv",
      }
    },
    {
      name: "clipcon-arc-agent",
      script: "/home/ubuntu/NexClip/venv/bin/python",
      args: "server.py",
      cwd: "/home/ubuntu/NexClip/nexearch/arc",
      interpreter: "none",
      env: {
        APP_ENV: "production",
        HOME: "/home/ubuntu",
        PATH: "/home/ubuntu/.deno/bin:/home/ubuntu/NexClip/venv/bin:/usr/local/bin:/usr/bin:/bin",
        VIRTUAL_ENV: "/home/ubuntu/NexClip/venv",
      }
    },
    {
      name: "clipcon-frontend",
      script: "npm",
      args: "start",
      cwd: "/home/ubuntu/NexClip/frontend",
      interpreter: "none",
      env: {
        NODE_ENV: "production",
        PORT: 3000
      }
    }
  ]
};
