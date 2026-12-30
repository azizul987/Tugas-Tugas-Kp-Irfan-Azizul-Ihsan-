import { app } from "./server.js";
import { syncBlockedIps } from "./services/blockedIps.js";

void syncBlockedIps();
setInterval(syncBlockedIps, 60_000).unref();

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Server is running on port ${port}`));
