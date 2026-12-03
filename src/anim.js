// Compatibility fallback: this source archive does not include the optional character animation module.
// Keep menus and expeditions functional; the game still uses its normal procedural scout rig where available.
const Anim=window.Anim||{mkAvatar:()=>null,drive:()=>{}};
