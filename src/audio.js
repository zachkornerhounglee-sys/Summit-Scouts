// Safe audio fallback for source archives without the optional audio module.
// Sound calls are intentionally no-ops; gameplay does not depend on audio being available.
const Sfx=window.Sfx||new Proxy({}, {get:()=>()=>{}});
