# Поддерживаемые команды

Файл создаёт `node tools/docs.mjs` из таблиц движка. Всего форм команд: 1063.

Как читать: `[ ... ]` можно не писать, `{ a | b }` выбирают одно, `<...>` заменяют своим значением. Любое слово можно сократить, пока оно однозначно. Почти каждую команду настройки снимает `undo`.

Звёздочкой отмечены команды, которые записываются в конфигурацию, но на работу сети не влияют. Терминал сам сообщает об этом.

## Просмотр и проверка (в любом режиме) (161)

```text
  display [wlan] ap-group {all|name <name>}
  display [wlan] regulatory-domain-profile {all|name <name>}
  display [wlan] security-profile {all|name <name>}
  display [wlan] ssid-profile {all|name <name>}
  display [wlan] vap {all|ap-group <name>|ssid <name>}
  display [wlan] vap-profile {all|name <name>}
  display acl {all|<2000-4999>|name <name>}
  display ap all
  display ap unauthorized record
  display ap {ap-id <number>|ap-name <name>|ap-group <name>|by-state <name>}
  display arp [all|dynamic|static|interface <interface>|<ip>|vlan <1-4094>]
  display bfd session {all|discriminator <number>} [verbose]
  display bgp peer
  display bgp peer <ip> [verbose|log-info]
  display bgp peer verbose
  display bgp routing-table
  display bgp routing-table <ip> [<mask>]
  display bgp routing-table peer <ip> {received-routes|advertised-routes} [<text>]
  display bgp {network|group} [<text>]
  display capwap configuration
  display clock
  display compare configuration
  display configuration candidate
  display configuration changes
  display counters [interface]
  display cpu-usage
  display current-configuration
  display current-configuration <name>
  display current-configuration all
  display current-configuration configuration [<name>] [<name>]
  display current-configuration interface [<interface>]
  display current-configuration section [include-default] <text>
  display device
  display dhcp client [interface <interface>]
  display dhcp relay {statistics|interface <interface>|all}
  display dhcp server statistics
  display dhcp snooping [<text>]
  display dns {server|dynamic-host}
  display elabel
  display error-down recovery
  display esn
  display eth-trunk [<0-63>] [verbose]
  display fan
  display fib [<text>]
  display firewall packet-filter default {all|interzone <name> <name>}
  display firewall session table [verbose]
  display history-command
  display ike sa [v2] [<text>]
  display ike {proposal|peer} [<text>]
  display interface [<interface>]
  display interface brief
  display interface description [<interface>]
  display interface {Vlanif|GigabitEthernet|Ethernet|Eth-Trunk|LoopBack|Serial|Tunnel}
  display ip as-path-filter [<name>]
  display ip host
  display ip interface [<interface>]
  display ip interface brief [<interface>]
  display ip ip-prefix [<name>]
  display ip pool [name <name>|interface <interface>] [all|used|expired|conflict|used <ip>]
  display ip routing-table
  display ip routing-table <ip> [<mask>] [verbose|longer-match]
  display ip routing-table ip-prefix <name>
  display ip routing-table protocol {direct|static|ospf|isis|rip|bgp|unr} [inactive|verbose]
  display ip routing-table statistics
  display ip routing-table vpn-instance <text>
  display ipsec sa [brief|<text>]
  display ipsec {proposal|policy} [<text>]
  display ipv6 interface [<interface>]
  display ipv6 interface brief
  display ipv6 neighbors [<text>]
  display ipv6 routing-table [<text>]
  display isis [<1-65535>] interface [<text>]
  display isis [<1-65535>] peer [verbose|<text>]
  display isis [<1-65535>] route [<text>]
  display isis [<1-65535>] {lsdb|brief|error} [<text>]
  display lldp neighbor [interface <interface>]
  display lldp neighbor brief
  display local-user [<text>]
  display logbuffer [<text>]
  display mac-address [dynamic|static|sticky|security] [vlan <1-4094>|interface <interface>|<mac>]
  display memory-usage
  display mux-vlan
  display nat address-group [<number>]
  display nat outbound [<text>]
  display nat session {all|protocol <name>|source <text>|destination <text>|number} [verbose]
  display nat {static|server}
  display nat-policy {all|rule all}
  display nqa results [test-instance <name> <name>]
  display ntp-service sessions [verbose]
  display ntp-service status
  display ntp-service trace
  display ospf [<1-65535>] brief
  display ospf [<1-65535>] interface [<interface>|all] [verbose]
  display ospf [<1-65535>] lsdb
  display ospf [<1-65535>] lsdb {router|network|summary|asbr|ase|nssa} [<ip>] [originate-router <ip>] [self-originate]
  display ospf [<1-65535>] peer [<interface>] [<ip>]
  display ospf [<1-65535>] peer brief
  display ospf [<1-65535>] routing [<ip>]
  display ospf [<1-65535>] {abr-asbr|vlink|spf-statistics|asbr-summary}
  display ospf [<1-65535>] {error|cumulative|statistics} [<text>]
  display ospfv3 [<1-65535>] peer [verbose]
  display ospfv3 [<1-65535>] {routing|interface|lsdb} [<text>]
  display policy interzone [<text>]
  display port vlan [<interface>] [active]
  display port-group [all|<name>]
  display port-isolate group {all|<1-64>}
  display port-security [interface <interface>]
  display power
  display pppoe-client session {summary|packet} [<text>]
  display pppoe-server session {all|packet} [<text>]
  display rip [<1-65535>]
  display rip [<1-65535>] {interface|neighbor} [<text>]
  display rip [<1-65535>] {route|database} [<text>]
  display ripng [<1-65535>] [route]
  display route-policy [<name>]
  display router id
  display saved-configuration
  display saved-configuration last
  display security-policy {all|rule {all|<name>|name <name>}}
  display snmp-agent [<text>]
  display ssh server status
  display ssh {server session|user-information [<name>]}
  display startup
  display station {all|ssid <name>|ap-id <number>|vlan <number>}
  display stp [instance <0-4094>] [interface <interface>]
  display stp [instance <0-4094>] brief
  display stp [instance <0-4094>] interface <interface> brief
  display stp region-configuration
  display stp vlan <1-4094>
  display stp {root|topology-change|tc-bpdu statistics|global}
  display super-vlan
  display tcp status
  display telnet server status
  display temperature {all|slot <number>}
  display this [include-default]
  display time-range {all|<name>}
  display traffic {classifier|behavior|policy} [user-defined] [<name>]
  display traffic-filter {applied-record|statistics <text>}
  display traffic-policy applied-record [<name>]
  display trunkmembership eth-trunk <0-63>
  display tunnel-info [<text>]
  display user-interface [<text>]
  display users
  display version
  display vlan [<1-4094>]
  display vlan {brief|summary}
  display vrrp [interface <interface>] [<1-255>] [verbose]
  display vrrp brief
  display zone [<name>] [interface]
  display {rsa|dsa|ecc} local-key-pair public
  ping [ip] (-c <1-1000>|-s <20-9600>|-a <ip>|-t <0-65535>|-m <1-10000>|-i <interface>|-h <1-255>|-n|-q|-f|-d|-r|-v|-vpn-instance <vpn>|-tos <number>)… <host>
  ping [ip] (-c <1-1000>|-s <20-9600>|-a <ip>|-t <0-65535>|-m <1-10000>|-i <interface>|-h <1-255>|-n|-q|-f|-d|-r|-v|-vpn-instance <vpn>|-tos <number>)… <ip>
  ping ipv6 (-c <1-1000>|-s <20-9600>|-a <ipv6>|-m <number>|-vpn-instance <vpn>)… <ipv6> [-i <interface>]
  ping {lsp|vpls} <text>
  save [all] [<name>]
  save logfile
  screen-length <0-512> temporary
  tracert (-a <ip>|-m <1-255>|-f <number>|-p <number>|-q <number>|-w <number>|-vpn-instance <vpn>|-name)… <ip>
  tracert <host>
  tracert ipv6 (-a <ipv6>|-m <1-255>)… <ipv6>
  undo screen-length temporary
```

## Пользовательский режим <...> (37)

```text
  clock datetime <hh:mm:ss> <name>
  clock daylight-saving-time <text>
  clock timezone <name> {add|minus} <0-13>
  clock timezone <name> {add|minus} <hh:mm:ss>
  copy <name> <name>
  delete [/unreserved] [/force] <name>
  dir [<name>]
  ftp <ip> [<number>]
  language-mode {chinese|english}
  more <name>
  pwd
  quit
  reboot [fast]
  refresh bgp <text>
  rename <name> <name>
  reset arp {all|dynamic|interface <interface>}
  reset bgp <text>
  reset firewall session table [<text>]
  reset mac-address
  reset nat session {all|<text>}
  reset ospf [<1-65535>] {process|counters} [<text>]
  reset saved-configuration
  reset {isis|rip|vrrp|stp|counters|traffic|dhcp|ip|ike|ipsec|pppoe-server|logbuffer|recycle-bin|acl} [<text>]
  run <text>
  startup saved-configuration <name>
  startup system-software <name>
  stelnet [-a <ip>] <ip> [<number>]
  super [<0-15>]
  system-view
  system-view immediately
  telnet [-a <ip>] <ip> [<number>]
  terminal {monitor|logging|debugging|trapping}
  tftp <ip> {get|put} <name> [<name>]
  undo clock timezone
  undo mac-address [<text>]
  undo terminal {monitor|logging|debugging|trapping}
  {ssh|sftp|scp} <text>
```

## Системный режим [...] (198)

```text
  aaa
  acl [number] <2000-4999> [match-order {auto|config}]
  acl ipv6 <text>
  acl name <name> [basic|advance|link|<2000-4999>] [match-order {auto|config}]
  arp static <ip> <mac> [vid <1-4094> [interface <interface>]]
  bfd
  bfd <name> bind peer-ip {<ip>|default-ip} (interface <interface>|source-ip <ip>)… [auto]
  bgp <as>
  capwap source {interface <interface>|ip-address <ip>}
  clock timezone <name> {add|minus} <0-13>
  clock timezone <name> {add|minus} <hh:mm:ss>
  cluster <text>
  cluster enable
  dhcp enable
  dhcp server group <name>
  dhcp server ping <text>
  dhcp snooping enable
  dhcp snooping enable vlan <vlan-list>
  dialer-rule
  dialer-rule <1-255> {ip {permit|deny}|acl <2000-3999>}
  diffserv <text>
  dns resolve
  dns server <ip>
  drop <text>
* firewall blacklist <text>
* firewall defend <text>
* firewall detect <text>
  firewall enable
  firewall packet-filter default {permit|deny} {all|interzone <name> <name> [direction {inbound|outbound}]}
* firewall session <text>
* firewall statistic <text>
  firewall zone [name] <name> [id <4-99>]
  ftp server enable
  header <text>
  http <text>
  http server enable
  ike peer <name> [v1|v2]
  ike proposal <1-99>
* info-center <text>
  info-center enable
  interface <interface>
  interface range <interface> to <interface>
  ip address-set <name> type {object|group}
  ip as-path-filter <name> {permit|deny} <text>
  ip community-filter [basic|advanced] <name> {permit|deny} (<community>|internet|no-advertise|no-export)…
  ip host <name> <ip>
  ip ip-prefix <name> [index <1-4294967295>] {permit|deny} <ip> <length> (greater-equal <0-32>|less-equal <0-32>)…
  ip pool <name>
  ip route-static <ip> <mask> <interface> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>)… [description <text>]
  ip route-static <ip> <mask> <interface> <ip> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>)… [description <text>]
  ip route-static <ip> <mask> <ip> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>)… [description <text>]
  ip route-static default-preference <1-255>
  ipsec policy <name> <1-10000> {manual|isakmp} [template <name>]
  ipsec proposal <name>
  ipv6
  ipv6 route-static <ipv6/len> <interface> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>)… [description <text>]
  ipv6 route-static <ipv6/len> <interface> <ipv6> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>)… [description <text>]
  ipv6 route-static <ipv6/len> <ipv6> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>)… [description <text>]
  ipv6 route-static <ipv6> <0-128> <interface> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>)… [description <text>]
  ipv6 route-static <ipv6> <0-128> <interface> <ipv6> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>)… [description <text>]
  ipv6 route-static <ipv6> <0-128> <ipv6> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>)… [description <text>]
  isis [<1-65535>]
  lacp priority <0-65535>
  lldp enable
* mac-address aging-time <text>
* mac-address blackhole <mac> [vlan <1-4094>]
  mac-address static <mac> <interface> vlan <1-4094>
  nat address-group <0-255> <ip> <ip>
  nat address-group <name> [<0-65535>]
  nat alg {all|ftp|dns|sip|rtsp} enable
* nat filter-mode <name>
* nat mapping-mode <text>
  nat server [<name>] [<0-1023>] [zone <name>] protocol {tcp|udp|icmp} global <ip> [<name>] inside <ip> [<name>] [no-reverse]
  nat server [<name>] [<0-1023>] global <ip> inside <ip> [no-reverse]
  nat static global <ip> inside <ip> [netmask <mask>]
  nat-policy
  nat-policy interzone <name> <name> {inbound|outbound}
  ndp enable
  nqa test-instance <name> <name>
  ntdp enable
  ntp-service access peer <2000-2999>
  ntp-service access query <2000-2999>
  ntp-service access server <2000-2999>
  ntp-service access synchronization <2000-2999>
  ntp-service authentication enable
  ntp-service authentication-keyid <1-4294967295> authentication-mode {md5|hmac-sha256} [cipher|plain] <name>
  ntp-service enable
  ntp-service refclock-master [<ip>] [<1-15>]
  ntp-service reliable authentication-keyid <1-4294967295>
  ntp-service server disable
  ntp-service source-interface <interface>
  ntp-service unicast-peer <ip> [<text>]
  ntp-service unicast-server <ip> (authentication-keyid <1-4294967295>|source-interface <interface>|preference|version <1-4>)…
  ospf [<1-65535>] [router-id <ip>]
  ospfv3 [<1-65535>]
  policy interzone <name> <name> {inbound|outbound}
  port-group <name>
  port-group group-member <interface> [to <interface>] [<interface>] [<interface>] [<interface>]
* port-isolate mode {l2|all}
  rip [<1-65535>]
  ripng [<1-65535>]
  route-policy <name> {permit|deny} node <0-65535>
  router id <ip>
  run <text>
  security-policy
* sftp <text>
  snmp-agent [<text>]
  ssh authentication-type default {password|rsa|all}
  ssh client first-time enable
  ssh server permit interface <interface>
* ssh server {timeout|authentication-retries|port|rekey-interval} <number>
  ssh server-source -i <interface>
  ssh user <name> 
  ssh user <name> authentication-type {password|rsa|password-rsa|all|dsa|ecc}
  ssh user <name> service-type {stelnet|sftp|all}
  ssh user <name> {sftp-directory|authorization-cmd|assign} <text>
  ssh user default-authentication-type {password|all}
  stelnet [-a <ip>] <ip> [<number>]
  stelnet server enable
  stp [instance <0-4094>] priority <0-61440>
  stp [instance <0-4094>] root {primary|secondary}
  stp bpdu-protection
* stp bridge-diameter <2-7>
* stp converge {fast|normal}
  stp disable
* stp edged-port default
  stp enable
* stp max-hops <1-40>
  stp mode {stp|rstp|mstp}
  stp pathcost-standard {dot1t|dot1d-1998|legacy}
  stp region-configuration
  stp tc-protection
* stp timer {hello|forward-delay|max-age} <number>
* stp timer-factor <1-10>
  sysname <text>
* telnet client-source -i <interface>
  telnet server enable
* telnet server port <number>
  telnet server-source -i <interface>
  time-range <name> {<hh:mm> to <hh:mm> {working-day|daily|off-day|(Mon|Tue|Wed|Thu|Fri|Sat|Sun)…}|from <text>}
  traffic behavior <name>
  traffic classifier <name> [operator {and|or}]
  traffic policy <name> [match-order {config|auto}]
  traffic-filter [vlan <1-4094>] {inbound|outbound} {acl {[ipv4] <2000-4999>|name <name>}|<2000-4999>}
  undo acl {[number] <2000-4999>|name <name>|all}
  undo bfd
  undo bfd <name>
  undo bgp [<as>]
  undo capwap source [<text>]
  undo dhcp enable
  undo firewall packet-filter default permit all
  undo firewall zone name <name>
  undo ftp server enable
  undo ike {proposal|peer} <name>
  undo info-center enable
  undo interface <interface>
  undo ip community-filter <name>
  undo ip ip-prefix <name> [index <number>]
  undo ip pool <name>
  undo ip route-static <ip> <mask> [<interface>] [<ip>] [<text>]
  undo ip route-static all
  undo ipsec policy <name> [<1-10000>]
  undo ipsec proposal <name>
  undo ipv6 route-static {<ipv6> <0-128>|<ipv6/len>} [<text>]
  undo isis <1-65535>
  undo mac-address [<text>]
  undo nat address-group <0-255>
  undo nat server <name>
  undo ospf <1-65535>
  undo ospfv3 <1-65535>
  undo port-group <name>
  undo rip <1-65535>
  undo ripng <1-65535>
  undo route-policy <name> [node <0-65535>]
  undo snmp-agent [<text>]
  undo ssh user <name>
  undo stelnet server enable
  undo stp [instance <0-4094>] priority
  undo stp [instance <0-4094>] root
  undo stp enable
  undo stp mode
  undo stp region-configuration
  undo sysname
  undo telnet server enable
  undo time-range <name> [<text>]
  undo traffic {classifier|behavior|policy} <name>
  undo traffic-filter [vlan <1-4094>] {inbound|outbound} [<text>]
  undo vlan <1-4094>
  undo vlan batch <vlan-list>
  user-interface maximum-vty <0-15>
  user-interface vty <0-20> [<0-20>]
  user-interface {console|con} 0
  vlan <1-4094>
  vlan batch <vlan-list>
  wlan [ac]
  {rsa|dsa|ecc} local-key-pair create
  {rsa|dsa|ecc} local-key-pair destroy
  {ssh|sftp|scp} <text>
```

## Интерфейс (218)

```text
  alias <text>
* arp anti-attack <text>
  arp broadcast enable
* arp expire-time <number>
* arp learning strict
  arp-proxy enable
  arp-proxy inner-sub-vlan-proxy enable
  arp-proxy inter-sub-vlan-proxy enable
  bandwidth <number>
  baudrate <number>
  bpdu enable
* broadcast-suppression <number>
  clock {rate|cpu-fast-sync} [<number>]
  combo-port {auto|copper|fiber}
  control-vid <1-4094> {dot1q-termination|qinq-termination} [rt-protocol]
  description <text>
  destination <ip>
  dhcp relay server-ip <ip>
  dhcp relay server-select <name>
  dhcp select {global|interface|relay}
  dhcp server dns-list <ip> [<ip>] [<ip>] [<ip>]
  dhcp server domain-name <name>
  dhcp server excluded-ip-address <ip> [<ip>]
  dhcp server lease {day <0-999> [hour <0-23> [minute <0-59>]]|unlimited}
  dhcp server static-bind ip-address <ip> mac-address <mac>
* dhcp snooping check <text>
  dhcp snooping enable
  dhcp snooping trusted
  dialer bundle <1-255>
* dialer timer <text>
  dialer user <name>
  dialer {enable-circular|number <name>}
  dialer-group <1-255>
  dot1q termination vid <1-4094>
  duplex {full|half}
  eth-trunk <0-63>
  firewall packet-filter <2000-3999> {inbound|outbound}
* flow-control
  gre checksum
  gre key [cipher|plain] <name>
  ip address <ip> <mask> [sub]
  ip address dhcp-alloc
  ip address ppp-negotiate
  ip address unnumbered interface <interface>
* ip source check user-bind enable
  ipsec policy <name>
  ipv6 address <ipv6/len> [eui-64]
  ipv6 address <ipv6> <0-128>
  ipv6 address <ipv6> link-local
  ipv6 address auto global
  ipv6 address auto link-local
  ipv6 enable
  ipv6 mtu <number>
  ipv6 nd ra halt
  isis authentication-mode {simple [plain|cipher] <name>|{md5|hmac-md5|hmac-sha256} [<1-255> [plain|cipher] <name>]|null}
  isis circuit-level {level-1|level-2|level-1-2}
  isis circuit-type p2p
  isis cost <1-16777214> [level-1|level-2]
  isis dis-priority <0-127> [level-1|level-2]
  isis enable [<1-65535>]
  isis silent [advertise-zero-cost]
* isis timer <text>
* jumboframe enable <number>
  keepalive [period <1-32767> [retry-times <1-255>]]
  lacp preempt {enable|delay <10-180>}
  lacp priority <0-65535>
  lacp timeout {fast|slow}
  least active-linknumber <1-8>
  link-protocol {ppp|hdlc|fr}
  lldp enable
  load-balance {src-ip|dst-ip|src-dst-ip|src-mac|dst-mac|src-dst-mac}
* loopback {internal|local}
  max active-linknumber <1-8>
  mode {lacp-static|lacp-dynamic|lacp|manual} [load-balance]
  mtu <46-9600>
* multicast-suppression <number>
  nat outbound <2000-3999> [address-group <0-255> [no-pat]|interface <interface>]
  nat server global <ip> inside <ip>
  nat server protocol {tcp|udp|icmp} global {current-interface|interface <interface>|<ip>} [<name>] inside <ip> [<name>] [<text>]
  nat static enable
  nat static global <ip> inside <ip> [netmask <mask>]
  ndp enable
  negotiation auto
  ntdp enable
  ospf authentication-mode {simple [plain|cipher] <name>|{md5|hmac-md5|hmac-sha256} [<1-255> [plain|cipher] <name>]|null}
* ospf bfd <text>
  ospf bfd enable
  ospf cost <1-65535>
  ospf dr-priority <0-255>
  ospf enable [<1-65535>] area <area>
* ospf mtu-enable
  ospf network-type {broadcast|nbma|p2mp|p2p}
  ospf smart-discover
  ospf timer dead <1-65535>
  ospf timer hello <1-65535>
* ospf timer {retransmit|wait|poll} <number>
* ospf trans-delay <number>
  ospfv3 <1-65535> area <area> [instance <0-255>]
  ospfv3 cost <1-65535>
  ospfv3 dr-priority <0-255>
  ospfv3 network-type {broadcast|nbma|p2mp|p2p}
  ospfv3 timer dead <1-65535>
  ospfv3 timer hello <1-65535>
  port default vlan <1-4094>
  port hybrid pvid vlan <1-4094>
  port hybrid {tagged|untagged} vlan {all|<vlan-list>}
  port link-type {access|trunk|hybrid|dot1q-tunnel}
  port mux-vlan enable
* port priority <0-7>
  port trunk allow-pass vlan {all|<vlan-list>}
  port trunk pvid vlan <1-4094>
  port vlan-mapping vlan <vlan-list> map-vlan <1-4094>
  port vlan-stacking vlan <vlan-list> stack-vlan <1-4094>
  port-isolate enable [group <1-64>]
* port-security aging-time <1-1440>
  port-security enable
  port-security mac-address sticky
  port-security mac-address sticky <mac> vlan <1-4094>
  port-security max-mac-num <1-4096>
  port-security protect-action {protect|restrict|shutdown}
  portswitch
  ppp authentication-mode {pap|chap} [pap|chap] [domain <name>]
  ppp chap password {cipher|simple} <name>
  ppp chap user <name>
* ppp ipcp default-route
  ppp ipcp dns <ip> [<ip>]
  ppp ipcp dns {request|admit-any}
* ppp mp <text>
  ppp pap local-user <name> password {cipher|simple} <name>
  pppoe-client dial-bundle-number <1-255> [on-demand] [<text>]
  pppoe-server bind virtual-template <0-1023>
  qinq termination pe-vid <1-4094> ce-vid <vlan-list>
  qinq vlan-translation enable
  remote address {<ip>|pool <pool>}
  restart
  rip authentication-mode {simple [plain|cipher] <name>|md5 {nonstandard|usual} [plain|cipher] <name> [<1-255>]}
  rip metricin <0-15>
  rip metricout <1-15>
  rip poison-reverse
  rip split-horizon
  rip summary-address <ip> <mask> [avoid-feedback]
  rip version {1|2} [broadcast|multicast]
  rip {output|input}
  ripng <1-65535> enable
  ripng metricin <0-15>
  ripng metricout <1-15>
  ripng poison-reverse
  ripng split-horizon
  service-manage enable
  service-manage {all|http|https|ping|ssh|snmp|telnet|netconf} {permit|deny}
* set flow-stat interval <number>
  shutdown
  source {<ip>|<interface>}
  speed <name>
  stp [instance <0-4094>] cost <1-200000000>
  stp [instance <0-4094>] port priority <0-240>
* stp bpdu-filter enable
  stp disable
  stp edged-port {enable|disable}
  stp enable
  stp loop-protection
  stp mcheck
* stp no-agreement-check
  stp point-to-point auto
  stp point-to-point force-true
  stp root-protection
  tcp adjust-mss <128-2048>
* timer hold <number>
  traffic-filter {inbound|outbound} {acl {[ipv4] <2000-4999>|name <name>}|<2000-4999>}
* traffic-limit <text>
  traffic-policy <name> inbound
  traffic-policy <name> outbound
  trunkport <interface> [to <interface>] [<interface>] [<interface>] [<interface>]
  trunkport <name> <name> to <name>
* trust {dscp|8021p}
  tunnel-protocol {gre [p2p|p2mp]|none|ipsec|ipv4-ipv6|ipv6-ipv4 [6to4|isatap]}
  undo dot1q termination vid <1-4094>
  undo eth-trunk
  undo ip address [<ip> <mask> [sub]]
  undo ip address dhcp-alloc
  undo ip address ppp-negotiate
  undo ip address unnumbered
  undo ipv6 address <ipv6/len> [eui-64]
  undo ipv6 nd ra halt
  undo mode
  undo nat outbound <2000-3999> [<text>]
  undo nat server <text>
  undo nat static [global <ip>] [<text>]
  undo negotiation auto
  undo port default vlan
  undo port hybrid [tagged|untagged] vlan {all|<vlan-list>}
  undo port hybrid pvid vlan
  undo port link-type
  undo port trunk allow-pass vlan {all|<vlan-list>}
  undo port trunk pvid vlan
  undo portswitch
  undo rip {output|input}
  undo service-manage enable
  undo shutdown
  undo stp [instance <0-4094>] cost
  undo stp [instance <0-4094>] port priority
  undo stp disable
  undo stp enable
  undo traffic-filter {inbound|outbound} [<text>]
  undo traffic-policy [<name>] inbound
  undo traffic-policy [<name>] outbound
  undo vrrp vrid <1-255> [<text>]
  virtualbaudrate <number>
  vlan-type dot1q <1-4094>
  vrrp vrid <1-255> authentication-mode {md5|simple} [plain|cipher] <name>
  vrrp vrid <1-255> preempt-mode disable
  vrrp vrid <1-255> preempt-mode timer delay <0-3600>
  vrrp vrid <1-255> priority <1-254>
  vrrp vrid <1-255> timer advertise <1-255>
  vrrp vrid <1-255> track bfd-session [session-name] <name> [{reduced|increased} <1-255>]
  vrrp vrid <1-255> track interface <interface> [{reduced|increased} <1-255>]
  vrrp vrid <1-255> track nqa <name> <name> [reduced <1-255>]
  vrrp vrid <1-255> virtual-ip <ip>
```

## VLAN (17)

```text
  access-vlan <vlan-list>
  aggregate-vlan
* arp anti-attack <text>
  description <text>
* dhcp snooping check <text>
  dhcp snooping enable
* ip source check user-bind enable
* mac-address learning disable
  mux-vlan
  name <text>
  port <interface> [to <interface>]
  subordinate group <vlan-list>
  subordinate separate <vlan-list>
* traffic-policy <name> {inbound|outbound}
  undo access-vlan [<vlan-list>]
  undo subordinate group [<vlan-list>]
  undo subordinate separate [<vlan-list>]
```

## Регион MSTP (7)

```text
  active region-configuration
  check region-configuration
  instance <0-4094> vlan <vlan-list>
  region-name <name>
  revision-level <0-65535>
  undo instance <1-4094> [vlan <vlan-list>]
  vlan-mapping modulo <1-64>
```

## OSPF и OSPFv3 (50)

```text
  abr-summary <ip> <mask> (advertise|not-advertise|cost <0-16777214>)…
  area <area>
  asbr-summary <ip> <mask> (not-advertise|tag <0-4294967295>|cost <0-16777214>)…
  authentication-mode {simple [plain|cipher] <name>|{md5|hmac-md5|hmac-sha256} [<1-255> [plain|cipher] <name>]|null}
  bandwidth-reference <1-2147483648>
  bfd all-interfaces <text>
  bfd all-interfaces enable
  default {cost <0-16777214>|type <1-2>|tag <0-4294967295>}
  default-cost <0-16777214>
  default-route-advertise (always|cost <0-16777214>|type <1-2>|permit-calculate-other|match <name>|route-policy <name>)…
  default-route-advertise (always|cost <0-16777214>|type <1-2>|tag <0-4294967295>)…
  description <text>
  enable log
  filter {<2000-2999>|ip-prefix <pfx>|route-policy <name>} export
  filter {<2000-2999>|ip-prefix <pfx>|route-policy <name>} import
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} export [{direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}|<interface>]
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} import [<interface>]
* graceful-restart
  import-route {direct|static|ripng [<1-65535>]|ospfv3 [<1-65535>]} (cost <0-16777214>|type <1-2>)…
  import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]} (cost <0-16777215>|type <1-2>|tag <0-4294967295>|route-policy <name>|med <0-4294967295>|cost-type <name>|{level-1|level-2|level-1-2})…
  log-peer-change
* lsa-arrival-interval <text>
* lsa-originate-interval <text>
* lsdb-overflow-limit <number>
  maximum load-balancing <1-32>
  network <ip> <wildcard> [description <text>]
  nssa (default-route-advertise|no-import-route|no-summary)…
  nssa (default-route-advertise|no-import-route|no-summary|flush-waiting-timer <1-40>|translator-always)…
* opaque-capability enable
  peer <ip> [dr-priority <0-255>]
  preference <1-255>
  preference ase <1-255>
  rfc1583 compatible
  router-id <ip>
  silent-interface {all|<interface>}
* spf-schedule-interval <text>
  stub [no-summary]
* stub-router [<text>]
  undo area <area>
  undo filter [<text>] export
  undo filter [<text>] import
  undo filter-policy [<text>]
  undo import-route <name> [<text>]
  undo import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}
  undo network <ip> <wildcard>
  undo nssa [<text>]
  undo preference [ase]
  undo silent-interface {all|<interface>}
  undo stub [<text>]
  vlink-peer <ip> [<text>]
```

## IS-IS (25)

```text
* area-authentication-mode <text>
* attached-bit advertise {always|never}
* auto-cost enable
  bfd all-interfaces enable
  circuit-cost <1-16777214>
  cost-style {narrow|wide|wide-compatible|narrow-compatible|compatible}
  default-route-advertise (always|cost <0-16777214>|type <1-2>|permit-calculate-other|match <name>|route-policy <name>)…
  description <text>
* domain-authentication-mode <text>
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} export [{direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}|<interface>]
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} import [<interface>]
  import-route isis level-2 into level-1 [filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>}|tag <number>]
  import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]} (cost <0-16777215>|type <1-2>|tag <0-4294967295>|route-policy <name>|med <0-4294967295>|cost-type <name>|{level-1|level-2|level-1-2})…
* ipv6 <text>
  is-level {level-1|level-2|level-1-2}
  is-name <name>
  log-peer-change
  maximum load-balancing <1-32>
  network-entity <name>
  preference <1-255>
* set-overload
  summary <ip> <mask> [<text>]
* timer <text>
  undo filter-policy [<text>]
  undo import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}
```

## RIP и RIPng (24)

```text
  bfd all-interfaces enable
  checkzero
  default-cost <0-15>
  default-route originate [cost <0-15>] [<text>]
  description <text>
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} export [{direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}|<interface>]
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} import [<interface>]
  host-route
  import-route {direct|static|ripng [<1-65535>]|ospfv3 [<1-65535>]} (cost <0-16777214>|type <1-2>)…
  import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]} (cost <0-16777215>|type <1-2>|tag <0-4294967295>|route-policy <name>|med <0-4294967295>|cost-type <name>|{level-1|level-2|level-1-2})…
  maximum load-balancing <1-32>
  network <ip>
* peer <ip>
  preference <1-255>
  silent-interface {all|<interface>}
  summary
* timers rip <text>
  undo filter-policy [<text>]
  undo import-route <name> [<text>]
  undo import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}
  undo network <ip>
  undo summary
  verify-source
  version <1-2>
```

## BGP (107)

```text
  aggregate <ip> <mask> (as-set|detail-suppressed|suppress-policy <name>|attribute-policy <name>)…
  as-notation plain
  bestroute <text>
  compare-different-as-med
  confederation <text>
  dampening
  default ipv4-unicast
  default local-preference <0-4294967295>
  default med <0-4294967295>
  default-route imported
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} export [{direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}|<interface>]
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} import [<interface>]
  graceful-restart
  group <name> [internal|external]
  import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]} (cost <0-16777215>|type <1-2>|tag <0-4294967295>|route-policy <name>|med <0-4294967295>|cost-type <name>|{level-1|level-2|level-1-2})…
  ipv4-family unicast
  ipv4-family {vpnv4|multicast|vpn-instance <name>|vpn-target} [<text>]
  ipv6-family [unicast] [<text>]
  log-peer-change
  maximum load-balancing [ibgp|ebgp] <1-32>
  network <ip> [<mask>] [route-policy <name>]
  peer {<ip>|<name>} advertise-community
  peer {<ip>|<name>} allow-as-loop [<1-10>]
  peer {<ip>|<name>} as-number <as>
  peer {<ip>|<name>} as-path-filter <name> export
  peer {<ip>|<name>} as-path-filter <name> import
  peer {<ip>|<name>} bfd <text>
  peer {<ip>|<name>} bfd enable
  peer {<ip>|<name>} capability-advertise <text>
  peer {<ip>|<name>} connect-interface <interface> [<ip>]
  peer {<ip>|<name>} default-route-advertise [<text>]
  peer {<ip>|<name>} description <text>
  peer {<ip>|<name>} ebgp-max-hop [<1-255>]
  peer {<ip>|<name>} enable
  peer {<ip>|<name>} fake-as <as>
  peer {<ip>|<name>} filter-policy <2000-3999> export
  peer {<ip>|<name>} filter-policy <2000-3999> import
  peer {<ip>|<name>} group <name>
  peer {<ip>|<name>} ignore
  peer {<ip>|<name>} ip-prefix <name> export
  peer {<ip>|<name>} ip-prefix <name> import
  peer {<ip>|<name>} keep-all-routes
  peer {<ip>|<name>} log-change
  peer {<ip>|<name>} next-hop-local
  peer {<ip>|<name>} password {cipher|simple} <name>
  peer {<ip>|<name>} preferred-value <0-65535>
  peer {<ip>|<name>} public-as-only
  peer {<ip>|<name>} reflect-client
  peer {<ip>|<name>} route-limit <text>
  peer {<ip>|<name>} route-policy <name> export
  peer {<ip>|<name>} route-policy <name> import
  peer {<ip>|<name>} route-update-interval <number>
  peer {<ip>|<name>} timer <text>
  peer {<ip>|<name>} valid-ttl-hops <number>
  preference <1-255> <1-255> <1-255>
  reflector cluster-id <name>
  router-id <ip>
  summary automatic
  synchronization
  timer <text>
  undo aggregate <ip> <mask>
  undo compare-different-as-med [<text>]
  undo dampening [<text>]
  undo default ipv4-unicast
  undo default local-preference [<text>]
  undo default med [<text>]
  undo default-route imported [<text>]
  undo filter-policy [<text>]
  undo group <name>
  undo import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}
  undo maximum load-balancing [<text>]
  undo network <ip> [<mask>]
  undo peer {<ip>|<name>}
  undo peer {<ip>|<name>} advertise-community [<text>]
  undo peer {<ip>|<name>} allow-as-loop [<text>]
  undo peer {<ip>|<name>} as-number [<text>]
  undo peer {<ip>|<name>} bfd [<text>]
  undo peer {<ip>|<name>} capability-advertise [<text>]
  undo peer {<ip>|<name>} connect-interface [<text>]
  undo peer {<ip>|<name>} default-route-advertise [<text>]
  undo peer {<ip>|<name>} description [<text>]
  undo peer {<ip>|<name>} ebgp-max-hop [<text>]
  undo peer {<ip>|<name>} enable
  undo peer {<ip>|<name>} fake-as [<text>]
  undo peer {<ip>|<name>} filter-policy [<name>] export
  undo peer {<ip>|<name>} filter-policy [<name>] import
  undo peer {<ip>|<name>} group [<text>]
  undo peer {<ip>|<name>} ignore [<text>]
  undo peer {<ip>|<name>} ip-prefix [<name>] export
  undo peer {<ip>|<name>} ip-prefix [<name>] import
  undo peer {<ip>|<name>} keep-all-routes [<text>]
  undo peer {<ip>|<name>} log-change [<text>]
  undo peer {<ip>|<name>} next-hop-local [<text>]
  undo peer {<ip>|<name>} password [<text>]
  undo peer {<ip>|<name>} preferred-value [<text>]
  undo peer {<ip>|<name>} public-as-only [<text>]
  undo peer {<ip>|<name>} reflect-client [<text>]
  undo peer {<ip>|<name>} route-limit [<text>]
  undo peer {<ip>|<name>} route-policy [<name>] export
  undo peer {<ip>|<name>} route-policy [<name>] import
  undo peer {<ip>|<name>} route-update-interval [<text>]
  undo peer {<ip>|<name>} timer [<text>]
  undo peer {<ip>|<name>} valid-ttl-hops [<text>]
  undo preference [<text>]
  undo reflector cluster-id [<text>]
  undo summary automatic [<text>]
  undo synchronization
```

## Route-policy (19)

```text
  apply as-path {<as> [<as>] [<as>] [<as>] [<as>]} {additive|overwrite}
  apply community {none|(<community>|internet|no-advertise|no-export|no-export-subconfed)…} [additive]
  apply cost [+|-] <0-4294967295>
  apply cost-type {type-1|type-2|internal|external}
  apply ip-address next-hop <ip>
  apply local-preference <0-4294967295>
  apply origin {igp|egp <as>|incomplete}
  apply preference <1-255>
  apply preferred-value <0-65535>
  apply tag <0-4294967295>
  if-match acl <name>
  if-match as-path-filter <name>
  if-match community-filter <name> [whole-match]
  if-match cost <0-4294967295>
  if-match interface <interface>
  if-match ip next-hop {acl <2000-2999>|ip-prefix <name>}
  if-match ip-prefix <name>
  if-match route-type {external-type1|external-type2|external-type1or2|internal|nssa-external-type1|nssa-external-type2}
  if-match tag <0-4294967295>
```

## ACL (7)

```text
  description <text>
  rule <0-4294967294> description <text>
  rule [<0-4294967294>] {permit|deny} (source {any|<ip> <wildcard>}|time-range <name>|logging|fragment|vpn-instance <vpn>)…
  rule [<0-4294967294>] {permit|deny} (source-mac <mac> [<mac>]|destination-mac <mac> [<mac>]|vlan-id <1-4094>|l2-protocol <name>|8021p <0-7>|time-range <name>)…
  rule [<0-4294967294>] {permit|deny} {ip|tcp|udp|icmp|igmp|gre|ospf|ipinip|<1-255>} (source {any|<ip> <wildcard>}|destination {any|<ip> <wildcard>}|source-port {eq <name>|gt <name>|lt <name>|neq <name>|range <name> <name>}|destination-port {eq <name>|gt <name>|lt <name>|neq <name>|range <name> <name>}|icmp-type {echo|echo-reply|ttl-exceeded|host-unreachable|port-unreachable|net-unreachable|<0-255> [<0-255>]}|time-range <name>|tcp-flag {established|ack|fin|psh|rst|syn|urg}|dscp <dscp>|precedence <prec>|tos <tos>|logging|fragment|vpn-instance <vpn>)…
  step <1-20>
  undo rule <0-4294967294> [<text>]
```

## Политики трафика (MQC) (14)

```text
* car <text>
  classifier <name> behavior <name>
  deny
  if-match acl <acl>
  if-match any
  if-match protocol {ip|ipv6|tcp|udp|icmp}
  if-match vlan-id <1-4094>
* if-match {dscp|8021p|source-mac|destination-mac|l2-protocol|inbound-interface} <text>
  permit
* queue <text>
* redirect interface <interface>
  redirect ip-nexthop <ip>
* remark <text>
  statistic enable
```

## Пулы DHCP (14)

```text
  dhcp-server <ip> [<0-19>]
  dns-list <ip> [<ip>] [<ip>] [<ip>]
  domain-name <name>
  excluded-ip-address <ip> [<ip>]
  gateway-list <ip> [<ip>] [<ip>] [<ip>]
  lease {day <0-999> [hour <0-23> [minute <0-59>]]|unlimited}
  lock
  logging
  nbns-list <ip> [<ip>] [<ip>] [<ip>]
  netbios-type <name>
  network <ip> [mask <mask>]
  option <1-254> [sub-option <1-254>] {ip-address <ip>|ascii <text>|hex <name>} [<ip>]
  static-bind ip-address <ip> mac-address <mac> [<text>]
* vpn-instance <name>
```

## Пользователи и линии доступа (29)

```text
  accounting-scheme <name>
  acl <2000-3999> inbound
  acl <2000-3999> outbound
  authentication-mode {aaa|password|none}
  authentication-scheme <name>
  authorization-scheme <name>
  domain <name> [admin]
  history-command max-size <0-256>
  idle-timeout <0-35791> [<0-59>]
  local-user <name> ftp-directory <name>
  local-user <name> password {irreversible-cipher|cipher|simple} <name> [privilege level <0-15>]
  local-user <name> privilege level <0-15>
  local-user <name> service-type (terminal|telnet|ssh|ftp|http|ppp|web|8021x|bind|x25-pad|api)…
  local-user <name> state {active|block}
  local-user <name> {idle-timeout|access-limit|user-group} <text>
  protocol inbound {all|ssh|telnet}
  screen-length <0-512> [temporary]
  set authentication password cipher
  set authentication password {cipher|simple} <name>
  shell
  speed <number>
  undo acl [<2000-3999>] inbound
  undo acl [<2000-3999>] outbound
  undo authentication-mode
  undo local-user <name> [<text>]
  undo set authentication password
  user privilege level <0-15>
  {authentication-mode|authorization-mode|accounting-mode} <text>
  {authentication-scheme|authorization-scheme|accounting-scheme|radius-server|hwtacacs-server|service-type|ip-pool} <text>
```

## IPsec и IKE (38)

```text
  ah authentication-algorithm <name>
  authentication-algorithm <name>
  authentication-method {pre-share|rsa-signature}
  dh <name>
* dpd <text>
  encapsulation-mode {tunnel|transport|auto}
  encryption-algorithm <name> [<128-256>]
  esp authentication-algorithm {md5|sha1|sha2-256|sha2-384|sha2-512|sm3}
  esp encryption-algorithm aes <128-256>
  esp encryption-algorithm {des|3des|aes-128|aes-192|aes-256|aes-cbc-128|aes-cbc-192|aes-cbc-256|sm1|sm4}
* exchange-mode {main|aggressive}
  ike-peer <name>
  ike-proposal <1-99>
  integrity-algorithm <name>
  local-address <ip>
  local-id-type <name>
* nat traversal
* pfs <name>
  pre-shared-key <name>
  pre-shared-key {cipher|simple} <name>
  prf <name>
  proposal <name>
  remote-address <ip>
  remote-id <name>
  remote-name <name>
  sa duration <60-604800>
  sa duration <text>
  sa spi inbound {esp|ah} <256-4294967295>
  sa spi outbound {esp|ah} <256-4294967295>
  sa string-key inbound {esp|ah} [cipher|simple] <name>
  sa string-key outbound {esp|ah} [cipher|simple] <name>
  sa trigger-mode {auto|traffic-based}
  security acl <3000-3999>
  transform {esp|ah|ah-esp}
  tunnel local <ip>
  tunnel remote <ip>
  undo version <1-2>
  version <1-2>
```

## BFD и NQA (21)

```text
  commit
  datasize <text>
  destination-address ipv4 <ip>
  detect-multiplier <number>
  discriminator local <1-16383>
  discriminator remote <1-16383>
  fail-percent <text>
  frequency <text>
  interval <text>
  min-rx-interval <number>
  min-tx-interval <number>
  mpls-passive
  probe-count <text>
  records <text>
  source-address ipv4 <ip>
  start now [<text>]
  test-type {icmp|tcp|udp|trace|http|dns|jitter}
  timeout <text>
  ttl <text>
  wtr <number>
  {stop|undo start}
```

## Межсетевой экран USG (38)

```text
  action {permit|deny|source-nat|no-nat}
  action {permit|deny}
  action {source-nat {easy-ip|address-group <name> [no-pat]}|no-nat|nat {easy-ip|address-group <name>}}
  add interface <interface>
  address [<0-4096>] <ip> {mask <mask>|<wildcard>}
  address-group <0-255> [no-pat]
  default action {permit|deny}
  description <text>
  destination-address {any|<ip> {<length>|mask <mask>|<wildcard>}|<ip/len>|address-set <name>}
  destination-zone {any|<name> [<name>] [<name>]}
* detect <name>
  disable
  easy-ip <interface>
* egress-interface <interface>
  enable
  mode {pat|no-pat global|no-pat local|full-cone global}
  policy <0-16000>
  policy destination {any|<ip> {<wildcard>|mask <mask>}|address-set <name>|range <ip> <ip>}
  policy service service-set <name>
  policy source {any|<ip> {<wildcard>|mask <mask>}|address-set <name>|range <ip> <ip>}
* profile <text>
  route enable
  rule move <name> {before|after} <name>
  rule name <name>
  section [<0-255>] <ip> [<ip>]
  service {any|protocol {tcp|udp} [source-port <name> [to <name>]] destination-port <1-65535> [to <1-65535>]|<name> [<name>] [<name>]}
  set priority <1-100>
  source-address {any|<ip> {<length>|mask <mask>|<wildcard>}|<ip/len>|address-set <name>}
  source-zone {any|<name> [<name>] [<name>]}
  undo add interface <interface>
  undo destination-address [<text>]
  undo destination-zone [<name>]
  undo policy destination [<text>]
  undo policy source [<text>]
  undo rule name <name>
  undo service [<text>]
  undo source-address [<text>]
  undo source-zone [<name>]
```

## Контроллер Wi-Fi (34)

```text
  ap auth-mode {mac-auth|sn-auth|no-auth}
* ap whitelist {mac <mac>|sn <name>}
  ap-group <name>
  ap-group name <name>
  ap-id <0-8191> [type-id <number>] [ap-mac <mac>] [ap-sn <name>]
  ap-mac <mac> [ap-id <0-8191>]
  ap-name <name>
* authentication-profile <name>
  country-code <name>
* dca-channel <text>
  forward-mode {direct-forward|tunnel|softgre <name>}
* max-sta-number <number>
* radio <0-2>
  regulatory-domain-profile [name] <name>
  regulatory-domain-profile name <name>
  security {open|{wpa2|wpa|wpa-wpa2|wpa3} {psk {pass-phrase|hex} <name> {aes|tkip|aes-tkip}|dot1x {aes|tkip|aes-tkip}}|wep [share-key]}
  security-profile [name] <name>
  security-profile name <name>
  service-vlan {vlan-id <1-4094>|vlan-pool <name>}
  ssid <text>
  ssid-hide enable
  ssid-profile [name] <name>
  ssid-profile name <name>
* traffic-profile <name>
* type <name>
  undo ap ap-id <0-8191>
  undo ap-group name <name>
  undo regulatory-domain-profile name <name>
  undo security-profile name <name>
  undo ssid-profile name <name>
  undo vap-profile [name] <name> wlan <1-16> [<text>]
  undo vap-profile name <name>
  vap-profile [name] <name> wlan <1-16> [radio {all|<0-2>}]
  vap-profile name <name>
```

## Группа портов (1)

```text
  group-member <interface> [to <interface>] [<interface>] [<interface>] [<interface>]
```

## Общие команды настройки (4)

```text
  clear configuration candidate
  commit [description <text>]
  quit
  return
```

## Что не моделируется

- Это модель сети, а не настоящая прошивка: протоколы сходятся сразу, без таймеров Hello, состояний Listening и Learning и без перехода через ExStart.
- Нет захвата пакетов (Wireshark) и подключения к настоящей сети компьютера. Облако изображает интернет: отвечает на публичные адреса, знает несколько имён, например google.com.
- MPLS, L2VPN и L3VPN (VPN-instance), VXLAN, EVPN, Segment Routing не моделируются.
- Мультикаст (IGMP, PIM) не моделируется. MCS работает как обычный узел.
- Очереди QoS, ограничение скорости, счётчики пакетов и загрузка каналов не моделируются. Политики трафика умеют разрешать, запрещать и перенаправлять.
- RADIUS, HWTACACS, 802.1X, портал и SNMP не моделируются: команды сохраняются или честно отклоняются.
- BGP работает для IPv4 unicast. BGP4+, конфедерации и BGP в VPN не поддерживаются. Правила ACL для IPv6 не поддерживаются.
- IPsec: политики manual и isakmp с pre-shared key. Шаблоны, сертификаты, L2TP и SSL VPN не поддерживаются.
- Туннели: только GRE. Frame Relay, ATM, E1 и MP не поддерживаются.
- Горячее резервирование USG (HRP), стек и CSS не поддерживаются.
- Стойка показывает устройства в нашем рисунке: расположение портов похоже на настоящее, но не копирует его точно.
- Пароли из конфигураций настоящих устройств зашифрованы, прочитать их нельзя: вход с таким паролем принимается, пока вы не зададите свой.
