import { icon, type Icon } from './icons'
import { formations, horizons, lights } from './presets'

export const $=<T extends HTMLElement=HTMLElement>(id:string) => document.getElementById(id) as T

export const controls = {
  wind:['Wind speed',0,10,.1,' m/s'],
  density:['Density',0,100,1,'%'],
  az:['Sun azimuth',0,360,1,'°'],
  el:['Sun elevation',0,90,1,'°'],
  slice:['Cutaway slice',0,100,1,'%'],
  split:['Direct vs composite',0,100,1,'%']
} as const
export type Control=keyof typeof controls

function button(id:string, glyph:Icon, label:string, style='icon', size=18) {
  return `<button class="${style}" id="${id}" title="${label}" aria-label="${label}">${icon(glyph,size)}</button>`
}
function range(id:Control) {
  const [label, min, max, step] = controls[id]
  return `<div class="range">
    <div class="line"><label for="${id}">${icon(id,16)} ${label}</label><output for="${id}" id="${id}Value"></output></div>
    <input id="${id}" type="range" min="${min}" max="${max}" step="${step}"/>
  </div>`
}
function select(id:string, label:string) {
  return `<div class="select">
    <span class="field-label" id="${id}Label">${label}</span>
    <button class="choice" id="${id}" aria-labelledby="${id}Label ${id}Name" aria-expanded="false" aria-controls="${id}Menu" aria-haspopup="listbox">
      <span id="${id}Name"></span>${icon('down',16)}
    </button>
    <div class="menu" id="${id}Menu" role="listbox" aria-labelledby="${id}Label" hidden></div>
  </div>`
}
export function swatch(id:string,i:number) {
  return id==='lighting'
    ? `<span class="swatch" style="background:linear-gradient(165deg,${lights[i].colors.join(',')})"></span>${lights[i].name}`
    : `${icon((['skyline','mountain','island','sky'] as const)[i],19)}${horizons[i]}`
}

export function studio() {
  $('studio').innerHTML=`
    <div class="shade"></div>
    <header>
      <div class="brand"><img src="/awan.svg" alt=""><h1>AWAN <span>MY</span></h1><div class="tagline">Malaysian Tropical Cloud Lab</div></div>
      <div class="tools">
        <span id="live"><i></i><span>Live</span></span>
        ${button('audio','mute','Ambient sound','circle',19)}
        ${button('capture','capture','Capture image','circle',19)}
        ${button('fullscreen','expand','Full screen','circle',18)}
        ${button('settings','sliders','Studio controls','circle',19)}
      </div>
    </header>
    <aside id="panel" aria-label="Studio controls">
      <div class="panel-title">
        <h2>${icon('sliders',19)} Atmosphere</h2>
        ${button('reset','reset','Reset controls','icon',16)}
        ${button('collapse','up','Collapse controls')}
      </div>
      <div id="panelBody">
        <div class="choices">
          ${select('lighting','Lighting')}
          ${select('horizon','Horizon')}
        </div>
        <div class="controls">
          ${range('wind')}${range('density')}${range('az')}${range('el')}
          <div class="line seed"><label for="seed">${icon('seed',16)}Seed</label>
            <div class="seed-input"><input type="number" id="seed" min="0" max="999999" step="1" inputmode="numeric">${button('random','shuffle','Randomize seed','icon',16)}</div>
          </div>
        </div>
        <div class="analysis">
          <button id="inspect" aria-controls="inspectBody" aria-expanded="false">${icon('layers',17)} Inspection ${icon('down',16)}</button>
          <div id="inspectBody" hidden>${range('slice')}${range('split')}</div>
        </div>
      </div>
    </aside>
    <main>
      <div id="eyebrow"><span id="number">01</span><span class="total">/ &nbsp;08</span><i></i><span id="kind"></span></div>
      <div class="heading">
        <h2 id="name" aria-live="polite"></h2>
        <div class="arrows">${button('prev','left','Previous formation (←)','circle')}${button('next','right','Next formation (→)','circle')}</div>
      </div>
      <nav aria-label="Cloud formations">
        ${formations.map((f,i)=>`<button class="thumb" data-index="${i}" title="${f.name} (${f.kind})" aria-label="${f.name} (${f.kind})">
          <img alt="" draggable="false" src="/cloud-${i}.webp"/></button>`).join('')}
      </nav>
    </main>
    <footer>
      <div class="modes">
        ${button('pause','pause','Pause animation (Space)','circle',16)}
        <div class="segmented" role="group" aria-label="Camera mode">
          <button id="orbit">${icon('orbit',19)}Orbit</button>
          <button id="fly">${icon('fly',17)}Fly-through</button>
          <button id="cinema">${icon('cinema',18)}Cinema</button>
        </div>
      </div>
      <div class="hints">
        <span>${icon('drag',15)}<span id="dragHint">Drag to orbit</span></span>
        <span>${icon('mouse',15)}<span id="zoomHint">Scroll to zoom</span></span>
      </div>
      <button id="hide">${icon('eye',17)}Hide UI <kbd>H</kbd></button>
    </footer>
    <div id="splitter" hidden><b>Direct</b><b>Composite</b><span>${icon('split',18)}</span></div>`
}
