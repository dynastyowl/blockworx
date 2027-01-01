// Cloudflare Worker that starts the data jobs on time. GitHub's own timer runs them hours late.
// Setup: create the Worker, paste this file, add a secret named GH_TOKEN (a GitHub fine-grained token for this one
// repository with Actions: read and write), then add the four cron triggers listed in JOBS.
const JOBS = {
  '17 0 * * *': 'update-data.yml',   // daily close and on-chain data
  '37 1 * * *': 'derivs.yml',        // derivatives
  '7 * * * *': 'news.yml',           // headlines, hourly
  '23 * * * *': 'whales.yml'         // whale moves, hourly
};
export default {
  async scheduled(event, env) {
    const job = JOBS[event.cron];
    if (!job) throw new Error('No job for ' + event.cron);
    const r = await fetch(`https://api.github.com/repos/dynastyowl/blockworx/actions/workflows/${job}/dispatches`, {
      method: 'POST',
      headers: {authorization: 'Bearer ' + env.GH_TOKEN, accept: 'application/vnd.github+json', 'user-agent': 'keysandbones-timer', 'content-type': 'application/json'},
      body: JSON.stringify({ref: 'main'})
    });
    if (!r.ok) throw new Error(`${job}: GitHub answered ${r.status}`);
  },
  fetch() { return new Response('This Worker only runs on a timer.'); }
};
