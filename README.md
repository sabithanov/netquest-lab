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
- **Advanced topics.** MPLS LDP and L3VPN, BGP for IPv6 and EVPN, VXLAN on CE, PIM and IGMP with a source on the MCS, DSVPN, USG hot standby (HRP), login through RADIUS and HWTACACS.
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
2812 command forms are supported: 1833 work in the model, 979 more are kept in the configuration but do not change the network, and the terminal says so.

| Section | Work | Only kept |
| --- | --- | --- |
| Display and test (in any view) | 348 | 0 |
| User view &lt;...&gt; | 57 | 4 |
| System view [...] | 345 | 242 |
| Interface | 355 | 183 |
| VLAN | 28 | 24 |
| MSTP region | 7 | 0 |
| OSPF and OSPFv3 | 65 | 20 |
| IS-IS | 42 | 15 |
| RIP and RIPng | 25 | 4 |
| BGP and its address families | 163 | 42 |
| VPN instances and tunnel policies | 15 | 7 |
| MPLS and LDP | 8 | 23 |
| Multicast | 3 | 32 |
| VXLAN: bridge domains and EVPN | 7 | 9 |
| Policy-based routing | 3 | 2 |
| QoS queues and maps | 5 | 1 |
| RADIUS and HWTACACS templates | 14 | 24 |
| Zones on AR routers | 8 | 5 |
| Route policies | 34 | 13 |
| ACLs for IPv4 and IPv6 | 9 | 0 |
| Traffic policies (MQC) | 35 | 14 |
| DHCP pools | 17 | 21 |
| Users and login lines | 29 | 30 |
| IPsec and IKE | 34 | 26 |
| BFD and NQA | 21 | 0 |
| USG firewall | 50 | 54 |
| Wi-Fi controller | 69 | 148 |
| Sections that are only stored | 32 | 36 |
| Port group | 1 | 0 |
| Common configuration commands | 4 | 0 |
<!-- /commands -->

The full list is in [docs/COMMANDS.md](docs/COMMANDS.md) and in the help of the site (F1). An unknown command gets an error with the `^` mark.

## What is not simulated

<!-- limits -->
- This is a model of a network, not real firmware: protocols converge at once, without Hello timers, the Listening and Learning states or the steps through ExStart.
- Packets can be captured and saved for Wireshark, but only those of ping, tracert, telnet and web pages. There is no connection to the real network of your computer. The cloud plays the internet: it answers for public addresses and knows a few names, for example google.com.
- QoS (car, lr, gts, queues) acts on the streams of the Traffic tab, not on ping: delay and jitter are not counted. The counters count the packets of ping, tracert, telnet and web pages, not the service packets of protocols.
- SNMP, stacks, NetStream, PKI and L2TP are only kept in the configuration. The terminal says so after every such command.
- MPLS: LDP, static LSPs, simple TE along the shortest path and L3VPN work. There is no L2VPN, VPLS, Segment Routing, fast reroute or bandwidth.
- BGP: IPv4, IPv6, VPNv4 and EVPN for VXLAN. There is no VPNv6 and no multicast families.
- VXLAN: layer 2 bridges and the gateway on Vbdif. VPN routes are not exchanged by EVPN (type 5).
- Multicast: PIM-DM, PIM-SM and IGMP for IPv4. MSDP, MLD and PIM for IPv6 are only kept.
- IPsec: manual and isakmp policies with a pre-shared key. Templates, profiles, certificates and SSL VPN do not work.
- Frame Relay, ATM, E1 and PPP bundles (MP) do not work.
- USG: antivirus, IPS and URL profiles, users and virtual systems are only kept.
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
