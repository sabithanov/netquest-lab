// Everything the page and the tests need from the engine. The command tables register themselves when they are loaded.
export { Net, newServices } from './net.js';
export { Vrp, CMDS, feed, loadConfig, words, VIEWS } from './vrp.js';
import './cmd-config.js';
import './cmd-exec.js';
export { logLine, stamp, hms, ntpState } from './cmd-display.js';
export { HostShell, setStatic, setDhcp, hostAddr, hostGw, hostDns, dhcpWhy } from './host.js';
export { Term } from './term.js';
export * from './project.js';
export { MODELS, CATS, CARDS, cableFor, hasCli, portsOf } from './catalog.js';
export * as IP from './ip.js';
export { inRange, http, resolve, RANGE, dhcp } from './services.js';
export { peer, loops, linkType, pvidOf } from './l2.js';
export { get, has, kids, list, put, configText } from './config.js';
export { zoneOf } from './l3.js';
