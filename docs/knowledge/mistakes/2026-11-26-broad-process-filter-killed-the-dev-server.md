# A broad process filter killed the dev server (2026-11-26, tooling)

- **What happened:** stopping the QA server with `CommandLine -like '*<repo>*next*start*'` also matched the dev server's `start-server.js` child, so `next dev` on 3200 went down while an agent was using it.
- **Why it matters:** silent collateral damage. Another agent's before/after HTML comparison lost its server mid-task.
- **Do this instead:** filter on the exact port: `CommandLine -like '*next*start -p 3110*'`. Then confirm with `Get-NetTCPConnection -LocalPort <port> -State Listen`.
