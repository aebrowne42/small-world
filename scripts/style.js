// How the panels and buttons on the screen look. Sizes are in "em", so everything grows and shrinks with the window.
const CSS = `
.city { position: fixed; inset: 0; font: 500 clamp(12px, 1.75vmin, 22px)/1.4 "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif; color: #eef1f3; white-space: normal; text-shadow: none; user-select: none; }
.city .panel { position: absolute; pointer-events: auto; background: #14191dd9; border: 1px solid #ffffff1c; border-radius: .6em; box-shadow: 0 .4em 1.6em #0006; backdrop-filter: blur(10px); }
#ui .city button { font: inherit; font-weight: 600; color: #dfe5e9; background: none; border-radius: .4em; padding: .5em .8em; box-shadow: none; display: flex; align-items: center; gap: .55em; }
#ui .city button:hover { background: #ffffff1a; } #ui .city button:focus-visible { outline: 2px solid #9fd0ff; }
.city svg { width: 1.35em; height: 1.35em; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex: none; }
.city .stats { left: 1.2em; top: 1.2em; width: 19em; padding: 1em 1.15em .95em; box-sizing: border-box; }
.city .stats h2 { margin: 0; font-size: .85em; font-weight: 600; color: #a9b4bb; } .city .stats .big { display: flex; align-items: baseline; gap: .5em; font-size: 2.3em; font-weight: 650; line-height: 1.15; font-variant-numeric: tabular-nums; } .city .stats .big small { font-size: .4em; font-weight: 600; color: #8fd19a; }
.city .stats dl { display: grid; grid-template-columns: 1fr auto; gap: .28em .8em; margin: .7em 0 0; padding-top: .7em; border-top: 1px solid #ffffff1c; } .city dt { color: #c3ccd2; } .city dd { margin: 0; text-align: right; font-weight: 650; font-variant-numeric: tabular-nums; }
.city .stats p { margin: .8em 0 0; padding: .55em .75em; border-radius: .4em; background: #ffffff12; border-left: .2em solid #7d8a92; } .city .stats p.homes { border-color: #ffc23d; } .city .stats p.shops { border-color: #3da5ff; } .city .stats p.road { border-color: #ff7a68; }
.city .time { right: 1.2em; top: 1.2em; display: flex; align-items: center; gap: .15em; padding: .3em .4em .3em 1em; } .city .time b { font-weight: 600; margin-right: .6em; min-width: 9.6em; font-variant-numeric: tabular-nums; } #ui .city .time button { padding: .45em; } #ui .city .time button.on { background: #ffffff2b; color: #fff; } .city .time i { width: 1px; height: 1.5em; background: #ffffff26; margin: 0 .3em; }
#ui .city .time button.sure { background: #b3392c; color: #fff; padding: .45em .7em; }
.city .tools { left: 50%; bottom: 1.2em; transform: translateX(-50%); display: flex; gap: .3em; padding: .4em; } #ui .city .tools button { padding: .65em 1.05em .65em .85em; white-space: nowrap; } .city kbd { font: 600 .78em/1.5 "Segoe UI", sans-serif; min-width: 1.5em; text-align: center; border-radius: .3em; background: #ffffff1f; color: #b9c3c9; }
.city .tools .homes svg { color: #ffc23d; } .city .tools .shops svg { color: #58b3ff; } .city .tools .clear svg { color: #ff7a68; } .city .tools .road svg { color: #c9d6df; }
#ui .city .tools button.on { color: #14191d; } #ui .city .tools button.on svg { color: inherit; } #ui .city .tools button.on kbd { background: #0002; color: #14191d; } #ui .city .tools .homes.on { background: #ffc23d; } #ui .city .tools .shops.on { background: #58b3ff; } #ui .city .tools .clear.on { background: #ff7a68; } #ui .city .tools .road.on { background: #dfe9f2; }
.city .help { left: 50%; bottom: 6em; transform: translateX(-50%); padding: .5em 1em; white-space: nowrap; pointer-events: none; display: flex; align-items: center; gap: 1em; font-variant-numeric: tabular-nums; }
.city .shape { display: flex; align-items: center; gap: .25em; margin: -.1em -.55em -.1em 0; pointer-events: auto; } #ui .city .shape button { padding: .35em .7em; } #ui .city .shape button.on { background: #dfe9f2; color: #14191d; }
.city .tip { left: 0; top: 0; padding: .6em .85em; max-width: 21em; pointer-events: none; } .city .tip b { display: block; font-weight: 650; } .city .tip span { color: #c3ccd2; }
.city [hidden] { display: none !important; }
`;
if (!document.getElementById('style-city')) document.head.append(Object.assign(document.createElement('style'), { id: 'style-city', textContent: CSS }));
