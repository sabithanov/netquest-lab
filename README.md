# NetQuest Lab

**English** · [Русский](README.ru.md)

A network lab in the browser. You draw a topology, connect devices with cables and type VRP commands. On the second tab the same devices stand in a rack: there you plug in the cables, the power and the console by hand.

It is an independent training simulator. It is not connected with Huawei or eNSP and contains none of their code, icons or firmware. The names of models and commands are used for teaching only.

![Topology](docs/topology.jpg)

![Hardware room](docs/room.jpg)

## How to run it

Only Node.js is needed. There is no build step and there are no libraries.

```
node tools/serve.mjs
```

Open http://localhost:8123. A double click on `index.html` does not work: a browser does not load modules from files on the disk.

Projects are kept in the browser itself, nothing is sent to a server.

## What is inside

- **Topology.** 29 models: AR and NE routers, S and CE switches, wireless controllers and access points, USG firewalls, PCs, servers, laptops, a cloud. Copper, fiber and serial cables, notes and coloured areas, undo and redo.
- **Command line.** Short forms, `?`, Tab, history, `---- More ----` pages, pasting a whole configuration, `save` and loading what was saved after a restart. Telnet and SSH from one device to another.
- **Hardware room.** Racks, power strips, a desk with a PC and a laptop. A cable goes from socket to socket, a power cord goes into the strip at the back of the rack, the console cable opens the console on the laptop. An RJ45 plug does not fit an SFP socket without a module.
- **One model.** A cable plugged in at the rack appears on the drawing at once, and the other way round.
- **The reason of a failure.** After a failed ping the site shows on which device the packet stopped and what is missing. The hints can be switched off for an exam.
- **Strict mode.** A device does not start without a power cord, and the console opens only from the laptop.
- **Advanced topics.** MPLS LDP and L3VPN, BGP for IPv6 and EVPN, VXLAN on CE, PIM and IGMP with a source on the MCS, DSVPN, USG hot standby (HRP), login through RADIUS and HWTACACS, 802.1X and web sign-in, L2VPN and VPLS, L2TP, IPsec templates, MSDP, M-LAG, RRPP, ERPS, Smart Link.
- **Traffic and packets.** A PC sends a stream, and speed limits and queues decide how much of it arrives. Packets of any port can be watched and saved as `.pcap` for Wireshark.
- **Management.** A server collects Syslog messages, SNMP traps and NetStream records; a PC asks devices by `snmpwalk`.
- **Activities with a score.** A teacher builds a network, writes the task and ticks what is checked. The student sees a percentage, the teacher gets a table of results.
- English, Russian and Kazakh, switched by the button at the top; dark and light theme; works on a phone.

## Activities with a score

![Activity](docs/activity.jpg)

1. The teacher builds and configures the finished network, then chooses "Create an activity" in the menu.
2. The program makes the list of checks from the finished network: cables, addresses, VLANs, trunks, OSPF areas, neighbours, routes, DHCP, NAT, ACLs. The teacher ticks the needed ones, sets the points and adds tests of the connection.
3. The teacher chooses what the student gets at the beginning: devices with cables, only devices, an empty sheet or a prepared network.
4. The `.nqa` file goes to the students. The second file, with the answer, stays with the teacher.
5. The student saves the work to a file. The teacher opens many files at once, every score is counted again from the network in the file, and the table can be saved as `.csv`.

Only an exact match counts. If an interface must be in OSPF area 0, area 1 gives nothing. The way of typing does not matter: `network` and `ospf enable` are equal.

The checks work in the browser of the student, so they cannot be hidden completely. The answer can be locked with a password.

## eNSP files

You can open a `.topo` file, a zip archive or a project folder with `vrpcfg.zip`, and the text of a configuration. Cables come to the same ports, notes and areas are kept.

You can save `.nqlab` (our own format), `.topo`, the text of all configurations and an `.svg` picture. The `.topo` file was checked by opening it again in NetQuest Lab, not in eNSP itself.

The folder `labs` holds the training topology Final Laboratory from the open repository [Kaiyrkhan/Huawei-Datacom_eNSP](https://github.com/Kaiyrkhan/Huawei-Datacom_eNSP).

## Commands

<!-- commands -->
2996 command forms are supported: 2142 work in the model, 707 are timers and limits that only `display` shows, 147 more are kept in the configuration without any effect, and the terminal says so.

| Section | Work | Shown by display | Only kept |
| --- | --- | --- | --- |
| Display and test (in any view) | 381 | 0 | 0 |
| User view &lt;...&gt; | 59 | 0 | 3 |
| System view [...] | 447 | 148 | 69 |
| Interface | 415 | 142 | 31 |
| VLAN | 36 | 20 | 0 |
| MSTP region | 7 | 0 | 0 |
| OSPF and OSPFv3 | 65 | 20 | 0 |
| IS-IS | 42 | 15 | 0 |
| RIP and RIPng | 25 | 4 | 0 |
| BGP and its address families | 163 | 17 | 25 |
| VPN instances and tunnel policies | 15 | 0 | 7 |
| MPLS and LDP | 8 | 23 | 0 |
| Multicast | 14 | 26 | 0 |
| VXLAN: bridge domains and EVPN | 8 | 8 | 0 |
| Policy-based routing | 6 | 1 | 1 |
| QoS queues and maps | 5 | 1 | 0 |
| RADIUS and HWTACACS templates | 16 | 22 | 0 |
| Zones on AR routers | 8 | 5 | 0 |
| Route policies | 34 | 13 | 0 |
| ACLs for IPv4 and IPv6 | 9 | 0 | 0 |
| Traffic policies (MQC) | 35 | 14 | 0 |
| DHCP pools | 25 | 13 | 0 |
| Users and login lines | 33 | 26 | 0 |
| IPsec and IKE | 37 | 22 | 1 |
| BFD and NQA | 21 | 0 | 0 |
| USG firewall | 74 | 26 | 9 |
| Wi-Fi controller | 98 | 119 | 0 |
| Sections that are only stored | 51 | 22 | 1 |
| Port group | 1 | 0 | 0 |
| Common configuration commands | 4 | 0 | 0 |
<!-- /commands -->

The full list is in [docs/COMMANDS.md](docs/COMMANDS.md) and in the help of the site (F1). An unknown command gets an error with the `^` mark.

## What is not simulated

<!-- limits -->
- This is a model of a network, not real firmware: protocols converge at once, without Hello timers, the Listening and Learning states or the steps through ExStart.
- Packets can be captured and saved for Wireshark, but only those of ping, tracert, telnet and web pages. There is no connection to the real network of your computer. The cloud plays the internet: it answers for public addresses and knows a few names, for example google.com.
- QoS (car, lr, gts, queues) acts on the streams of the Traffic tab, not on ping: delay and jitter are not counted. The counters count the packets of ping, tracert, telnet and web pages, not the service packets of protocols.
- Timers and limits of protocols are accepted and shown by display, but change nothing: the model converges at once. Stacks (iStack, CSS), CWMP, NETCONF, licenses and power over Ethernet are not simulated. The terminal says so after every command that has no effect.
- MPLS: LDP, static LSPs, simple TE along the shortest path, L3VPN, circuits (mpls l2vc) and VPLS with LDP work. There is no VPLS by BGP, Segment Routing, fast reroute or bandwidth.
- BGP: IPv4, IPv6, VPNv4 and EVPN for VXLAN. There is no VPNv6 and no multicast families.
- VXLAN: layer 2 bridges and the gateway on Vbdif. VPN routes are not exchanged by EVPN (type 5).
- Multicast: PIM-DM, PIM-SM, IGMP and MSDP for IPv4. MLD and PIM for IPv6 are only kept.
- IPsec: manual and isakmp policies, templates and profiles on tunnels. A certificate is only checked for the same CA, no real one is made. SSL VPN does not work.
- Frame Relay works only between two routers joined by a cable. ATM, E1 and PPP bundles (MP) do not work.
- USG: antivirus, IPS and virtual systems are only kept. The user of a rule is the one who signed in on the web page.
- The training RADIUS and HWTACACS servers exist only in this lab, a Server in eNSP does not have them.
- The rack shows devices in our own drawing: the ports are placed much like on the real ones, but it is not an exact copy.
- Passwords inside configurations of real devices are encrypted and cannot be read: a login with such a password is accepted until you set your own.
<!-- /limits -->

## How the project is built

| Folder | What is inside |
| --- | --- |
| `js/engine` | The engine: models, commands, switching, routing, services, activities, eNSP files. Works in the browser and in Node.js |
| `js/ui` | The drawing, terminals, windows, the hardware room, the help |
| `labs` | A training topology |
| `tests` | Tests of the engine |
| `tools` | The local server and the maker of the command list |

Tests:

```
node --test --test-concurrency=5 "tests/*.test.mjs"
```

After a change of the engine `node tools/docs.mjs` refreshes the command list and the tables in both README files.
