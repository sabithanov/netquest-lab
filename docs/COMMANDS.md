# Supported commands

This file is made by `node tools/docs.mjs` from the tables of the engine. There are 2996 command forms: 2142 work in the model, 707 are values (timers, limits) that change only what `display` shows, 147 are only kept in the configuration.

How to read it: `[ ... ]` may be left out, `{ a | b }` means one of them, `<...>` is replaced by your own value. Any word may be shortened while it stays clear. `undo` removes almost every setting.

A tilde marks timers and limits: protocols of the model converge at once, so such a value is accepted and shown by the matching `display` command. An asterisk marks commands that are written into the configuration but do not change the work of the network. The terminal says so itself.

## Display and test (in any view) (381)

```text
  display [wlan] ap-group {all|name <name>}
  display [wlan] regulatory-domain-profile {all|name <name>}
  display [wlan] security-profile {all|name <name>}
  display [wlan] ssid-profile {all|name <name>}
  display [wlan] vap {all|ap-group <name>|ssid <name>}
  display [wlan] vap-profile {all|name <name>}
  display aaa {configuration|online-fail-record|offline-record} [<text>]
  display access-user [{interface <interface>|username <name>|mac-address <mac>|online-fail-record}]
  display acl ipv6 {all|<2000-3999>|name <name>}
  display acl {all|<2000-4999>|name <name>}
  display alarm [<text>]
  display ap all
  display ap unauthorized record
  display ap {ap-id <number>|ap-name <name>|ap-group <name>|by-state <name>}
  display ap {config-info|run-info|performance statistics|elabel|traffic statistics|optical-info|port} [ap-id <number>|ap-name <name>|<text>]
  display ap {online-fail-record|offline-record|version|global configuration|by-group|by-ssid} [<text>]
  display ap-group {all|name <name>}
  display ap-type {all|name <name>}
  display area
  display arp [all|dynamic|static|interface <interface>|<ip>|vlan <1-4094>]
  display arp anti-attack {configuration {all|check user-bind interface <interface>}|statistics check user-bind interface <interface>}
  display arp statistics {all|slot <number>|interface <interface>}
  display auth-policy rule all
  display authentication {interface <interface>|mode|profile configuration [name <name>]}
  display auto-defend [<text>]
  display autoconfig-status [<text>]
  display bfd session {all|discriminator <number>} [verbose]
  display bfd {statistics|configuration all|interface|session statistics} [<text>]
  display bgp evpn all routing-table [<text>]
  display bgp evpn peer [verbose]
  display bgp ipv6 peer [verbose]
  display bgp ipv6 routing-table [<ipv6/len>|<ipv6> [<0-128>]]
  display bgp peer
  display bgp peer <ip> [verbose|log-info]
  display bgp peer verbose
  display bgp routing-table
  display bgp routing-table <ip> [<mask>]
  display bgp routing-table dampening parameter
  display bgp routing-table peer <ip> {received-routes|advertised-routes} [<text>]
  display bgp routing-table {dampened|flap-info}
  display bgp routing-table {statistics|community [<text>]|community-filter <name>|as-path-filter <name>|regular-expression <text>|different-origin-as|cidr|label}
  display bgp vpnv4 all peer [verbose]
  display bgp vpnv4 all routing-table
  display bgp vpnv4 vpn-instance <name> peer [verbose]
  display bgp vpnv4 vpn-instance <name> routing-table [<ip> [<mask>]]
  display bgp {network|group} [<text>]
  display bgp {paths|error|resource|bfd session all|dampening parameter} [<text>]
  display bpdu-tunnel [<text>]
  display bridge-domain [<1-16777215>] [brief|verbose]
  display capwap configuration
  display cfm [<text>]
  display clock
  display compare configuration
  display configuration candidate
  display configuration changes
  display controller [<text>]
  display counters [inbound|outbound] [interface [<interface>]]
  display cpu-defend [<text>]
  display cpu-usage
  display cpu-usage history [<text>]
  display css [<text>]
  display current-configuration
  display current-configuration <name>
  display current-configuration all
  display current-configuration configuration [<name>] [<name>]
  display current-configuration interface [<interface>]
  display current-configuration section [include-default] <text>
  display debugging [<text>]
  display default-parameter {bgp|ospf|isis|rip|mpls ldp|ntp-service|<name>}
  display device
  display device manufacture-info
  display dfs-group <1-16> [m-lag|node <1-2> m-lag brief|peer-link]
  display dhcp client [interface <interface>]
  display dhcp relay {statistics|interface <interface>|all}
  display dhcp server statistics
  display dhcp snooping [<text>]
  display dhcp static user-bind all
  display dhcpv6 pool [<name>] [<text>]
  display dhcpv6 {server|statistics|duid|client|relay} [<text>]
  display diagnostic-information [<text>]
  display diffserv domain [all|name <name>]
  display dns {proxy|relay} [<text>]
  display dns {server|dynamic-host}
  display domain [name <name>]
  display dot1x [interface <interface>]
  display drop-profile [all|name <name>|<name>]
  display e-trunk <1-16>
  display efm [<text>]
  display elabel
  display environment [<text>]
  display erps [ring <1-255>] [verbose]
  display error-down recovery
  display esn
  display eth-trunk [<0-63>] [verbose]
  display fan
  display fib [<text>]
  display fib statistics [all]
  display firewall interzone [<name> <name>]
  display firewall packet-filter default {all|interzone <name> <name>}
  display firewall session table [verbose]
  display firewall session table {source|destination|protocol|service} <text>
  display firewall session {all|statistics|aging-time} [verbose]
  display firewall zone [<name>]
  display firewall {blacklist|defend|statistic|statistics|detect|mac-binding|fragment} [<text>]
  display firewall-nat session aging-time
  display fr {map-info|pvc-info|lmi-info|interface} [interface <interface>]
  display ftp-client [<text>]
  display ftp-server [<text>]
  display ftp-users [<text>]
  display gvrp {status|statistics}
  display health [<text>]
  display history-command
  display hrp history-information
  display hrp state [verbose]
  display hrp {interface|configuration check all|group|track}
  display hwtacacs-server {configuration|template} [template] [<name>]
  display icmp configuration
  display igmp group [interface <interface>] [<ip>] [verbose|static]
  display igmp interface [<interface>]
  display igmp routing-table
  display igmp-snooping [vlan [<1-4094>]] [configuration]
  display igmp-snooping {port-info|router-port|statistics} [vlan <1-4094>]
  display ike sa [v2] [<text>]
  display ike {proposal|peer} [<text>]
  display info-center [<text>]
  display interface <interface> rate
  display interface [<interface>]
  display interface brief
  display interface counters [inbound|outbound]
  display interface description [<interface>]
  display interface eth-trunk <0-63>
  display interface {Vlanif|GigabitEthernet|Ethernet|Eth-Trunk|LoopBack|Serial|Tunnel}
  display interface {dialer|virtual-template|vlanif|loopback|tunnel} <number>
  display ip address-set [verbose] [<name>] [item]
  display ip as-path-filter [<name>]
  display ip fib [<text>]
  display ip host
  display ip interface [<interface>]
  display ip interface brief [<interface>]
  display ip ip-prefix [<name>]
  display ip ipv6-prefix [<name>]
  display ip netstream cache {origin|statistics} [<text>]
  display ip netstream export
  display ip policy-based-route
  display ip pool [name <name>|interface <interface>] [all|used|expired|conflict|used <ip>]
  display ip routing-table
  display ip routing-table <ip> [<mask>] [verbose|longer-match]
  display ip routing-table ip-prefix <name>
  display ip routing-table protocol {direct|static|ospf|isis|rip|bgp|unr} [inactive|verbose]
  display ip routing-table statistics
  display ip routing-table vpn-instance <name>
  display ip routing-table vpn-instance <name> <ip> [<mask>] [verbose]
  display ip routing-table vpn-instance <name> protocol {direct|static|ospf|isis|rip|bgp}
  display ip routing-table {limit|acl <2000-2999>|time-range <text>}
  display ip service-set [verbose] [<name>] [item]
  display ip source check user-bind interface <interface>
  display ip vpn-instance
  display ip vpn-instance <name>
  display ip vpn-instance interface
  display ip vpn-instance verbose [<name>]
  display ip {community-filter|extcommunity-filter|rd-filter} [<name>]
  display ip-link [<name>] [verbose]
  display ip-subnet-vlan vlan {all|<1-4094>}
  display ipsec profile [name <name>|brief]
  display ipsec sa [brief|<text>]
  display ipsec {proposal|policy} [<text>]
  display ipv6 interface [<interface>]
  display ipv6 interface brief
  display ipv6 neighbors [<text>]
  display ipv6 routing-table [<text>]
  display ipv6 {routing-table protocol {direct|static|ospfv3|isis|ripng|bgp}|fib|statistics|tunnel|pathmtu all} [<text>]
  display isis [<1-65535>] interface [<text>]
  display isis [<1-65535>] peer [verbose|<text>]
  display isis [<1-65535>] route [<text>]
  display isis [<1-65535>] {lsdb|brief|error} [<text>]
  display isis [<1-65535>] {spf-log|name-table|statistics|bfd session all|cost|mesh-group|graceful-restart status} [<text>]
  display keepalive [<text>]
  display key-chain [<text>]
  display keychain [<name>] [key-id <0-63>]
  display l2-multicast forwarding-table [vlan <1-4094>]
  display l2protocol-tunnel [<text>]
  display l2tp {tunnel|session}
  display license [<text>]
  display lldp neighbor [interface <interface>]
  display lldp neighbor brief
  display lldp {local|statistics|tlv-config} [<text>]
  display local-user [<text>]
  display logbuffer [<text>]
  display loopback-detect
  display mac-address [dynamic|static|sticky|security] [vlan <1-4094>|interface <interface>|<mac>]
  display mac-address bridge-domain <1-16777215>
  display mac-address dynamic <interface> [vlan <1-4094>]
  display mac-address {total-number|summary|aging-time|blackhole|flapping record|flapping|snooping} [<text>]
  display mac-authen [interface <interface>]
  display mac-limit [vlan <1-4094>|interface <interface>]
  display mac-vlan {mac-address {all|<mac>}|vlan <1-4094>}
  display memory-usage
  display mld interface [<interface>]
  display monitor-link group {all|<1-48>}
  display mpls interface [<text>]
  display mpls l2vc [<1-4294967295>|interface <interface>|brief]
  display mpls ldp
  display mpls ldp interface [<text>]
  display mpls ldp lsp [<ip> [<length>]]
  display mpls ldp session [all|<ip>|verbose]
  display mpls ldp {peer|adjacency} [<text>]
  display mpls lsp [verbose|<ip> [<length>]]
  display mpls rsvp-te [<text>]
  display mpls static-lsp [<name>] [verbose]
  display mpls te tunnel [<text>]
  display mpls te tunnel-interface [<interface>]
  display mpls {lsp statistics|label static available|label all|bfd statistics} [<text>]
  display msdp {brief|peer-status [<ip>]|sa-cache}
  display multicast forwarding-table [<text>]
  display multicast routing-table [<text>]
  display multicast rpf-info <ip> [<text>]
  display mux-vlan
  display nat address-group [<number>]
  display nat outbound [<text>]
  display nat session {all|protocol <name>|source <text>|destination <text>|number} [verbose]
  display nat {alg|mapping table {all|number}|overlap-address {all|<text>}|filter-mode|mapping-mode|mapping}
  display nat {static|server}
  display nat-policy {all|rule all}
  display netconf [<text>]
  display netstream [<text>]
  display nhrp peer {all|<ip>|static|dynamic}
  display nqa history [<text>]
  display nqa results [test-instance <name> <name>]
  display nqa-parameter [<text>]
  display ntp-service sessions [verbose]
  display ntp-service status
  display ntp-service trace
  display observe-port
  display ospf [<1-65535>] brief
  display ospf [<1-65535>] interface [<interface>|all] [verbose]
  display ospf [<1-65535>] lsdb
  display ospf [<1-65535>] lsdb {router|network|summary|asbr|ase|nssa} [<ip>] [originate-router <ip>] [self-originate]
  display ospf [<1-65535>] peer [<interface>] [<ip>]
  display ospf [<1-65535>] peer brief
  display ospf [<1-65535>] routing [<ip>]
  display ospf [<1-65535>] sham-link [area <area>]
  display ospf [<1-65535>] {abr-asbr|vlink|spf-statistics|asbr-summary}
  display ospf [<1-65535>] {error|cumulative|statistics} [<text>]
  display ospf [<1-65535>] {nexthop|request-queue|retrans-queue|bfd session all|mesh-group|sham-link|graceful-restart|global-statistics|sr}
  display ospfv3
  display ospfv3 [<1-65535>] peer [verbose]
  display ospfv3 [<1-65535>] {routing|interface|lsdb} [<text>]
  display patch-information [<text>]
  display pim bsr-info
  display pim interface [<interface>] [verbose]
  display pim ipv6 interface [<interface>]
  display pim neighbor [interface <interface>|<ip>|verbose]
  display pim routing-table [<ip>|<text>]
  display pim rp-info [<ip>]
  display pki {realm|entity|certificate} [<name>]
  display poe [<text>]
  display policy interzone [<text>]
  display policy-based-route [<name>]
  display port vlan [<interface>] [active]
  display port {forward-control|protected}
  display port-group [all|<name>]
  display port-isolate group {all|<1-64>}
  display port-mirroring
  display port-security [interface <interface>]
  display power
  display ppp mp [interface <text>]
  display pppoe-client session {summary|packet} [<text>]
  display pppoe-server session {all|packet} [<text>]
  display predefined-service [<text>]
  display profile type url-filter [name <name>]
  display protocol-vlan vlan {all|<1-4094>}
  display qos car {statistics interface <interface> {inbound|outbound}|{all|name <name>}}
  display qos lr {inbound|outbound} interface <interface>
  display qos queue {statistics interface <interface> [queue <0-7>]|statistics slot <number>}
  display qos queue-profile
  display qos queue-profile {all|name <name>}
  display qos schedule-profile {all|name <name>}
  display qos {map-table|gts|configuration|wred|phb-to-lp-map|local-precedence-queue-map} [<text>]
  display radio {all|ap-id <number>|ap-group <name>}
  display radius-server {configuration|template} [template] [<name>]
  display regulatory-domain-profile {all|name <name>}
  display rip [<1-65535>]
  display rip [<1-65535>] {interface|neighbor} [<text>]
  display rip [<1-65535>] {route|database} [<text>]
  display ripng [<1-65535>] [route]
  display rm [<text>]
  display route-policy [<name>]
  display router id
  display rrpp {brief|verbose|statistics} [domain <1-64>] [ring <1-64>]
  display saved-configuration
  display saved-configuration last
  display schedule [<text>]
  display security-policy {all|rule {all|<name>|name <name>}}
  display security-profile {all|name <name>}
  display serial [<text>]
  display sflow [<text>]
  display slot [<text>]
  display smart-link flush
  display smart-link group {all|<1-48>}
  display snmp-agent {sys-info [contact|location|version]|community [read|write]|usm-user|group|target-host|trap all|mib-view|local-engineid|statistics}
  display ssh server status
  display ssh {server session|user-information [<name>]}
  display ssid-profile {all|name <name>}
  display stack [<text>]
  display startup
  display station {all|ssid <name>|ap-id <number>|vlan <number>}
  display station {sta-mac <mac>|roam-track sta-mac <mac>|online-fail-record <text>|offline-record <text>|statistics}
  display storm-control [interface <interface>]
  display stp [instance <0-4094>] [interface <interface>]
  display stp [instance <0-4094>] brief
  display stp [instance <0-4094>] interface <interface> brief
  display stp region-configuration
  display stp vlan <1-4094>
  display stp {bridge {root|local}|abnormal-interface|history|active|error packet|region-configuration digest|process <number>|tc-notify} [<text>]
  display stp {root|topology-change|tc-bpdu statistics|global}
  display sub-vlan
  display super-vlan
  display tcp status
  display telnet server status
  display temperature {all|slot <number>}
  display this [include-default]
  display time-range {all|<name>}
  display traffic policy statistics {global [slot <number>]|interface <interface>|vlan <1-4094>} {inbound|outbound} [<text>]
  display traffic policy {interface [<interface>]|statistics-all}
  display traffic {classifier|behavior|policy} [user-defined] [<name>]
  display traffic-applied [interface [<interface>]|global] [inbound|outbound] [<text>]
  display traffic-filter {applied-record|statistics <text>}
  display traffic-policy applied-record [<name>]
  display traffic-policy rule all
  display traffic-statistics {interface <interface>|global} {inbound|outbound} [acl [name] <name>]
  display transceiver [<text>]
  display trapbuffer [<text>]
  display trunkmembership eth-trunk <0-63>
  display tunnel-info [all|<text>]
  display tunnel-policy [<name>]
  display urpf [interface <interface>|statistics]
  display user-interface [<text>]
  display users
  display vap-profile {all|name <name>}
  display vcmp status
  display version
  display vlan [<1-4094>]
  display vlan pool {all|name <name>}
  display vlan statistics [<1-4094>]
  display vlan {brief|summary}
  display vlanif
  display voice-vlan [<1-4094>] {status|oui}
  display vrrp [interface <interface>] [<1-255>] [verbose]
  display vrrp brief
  display vrrp {statistics|protocol-information|binding} [<text>]
  display vrrp6 [brief|interface <interface>] [<1-255>]
  display vsi [name <name>] [verbose|peer-info]
  display vxlan peer [vni <1-16777215>]
  display vxlan tunnel [<number>] [verbose]
  display vxlan vni [<1-16777215>] [verbose]
  display zone [<name>] [interface]
  display zone name <name>
  display {authentication-scheme|authorization-scheme|accounting-scheme} [<name>]
  display {firewall|nat} server-map
  display {ike statistics|ipsec statistics} [<text>]
  display {ip socket|socket} [<text>]
  display {ip|tcp|udp|icmp} statistics
  display {l2tp|nqa-agent} [<text>]
  display {lacp {brief|statistics eth-trunk <0-63>}|e-trunk <number>}
  display {ndp|ntdp|cluster|vlan-mapping|switchover state|macsec} [<text>]
  display {references|wlan config-errors|wlan calibrate|wlan ids|wlan ac|channel|ac protect|wids|mesh|wds|country-code|{sta-blacklist-profile|sta-whitelist-profile|traffic-profile|radio-2g-profile|radio-5g-profile|ap-system-profile|rrm-profile|wired-port-profile|air-scan-profile|wids-profile}} [<text>]
  display {rsa|dsa|ecc} local-key-pair public
  display {web-manager|user-manage|vsys|engine|profile|traffic-policy rule|policy-based-route rule|sslvpn|healthcheck|link-group} [<text>]
  ping [ip] (-c <1-1000>|-s <20-9600>|-a <ip>|-t <0-65535>|-m <1-10000>|-i <interface>|-h <1-255>|-n|-q|-f|-d|-r|-v|-vpn-instance <vpn>|-tos <number>)… <host>
  ping [ip] (-c <1-1000>|-s <20-9600>|-a <ip>|-t <0-65535>|-m <1-10000>|-i <interface>|-h <1-255>|-n|-q|-f|-d|-r|-v|-vpn-instance <vpn>|-tos <number>)… <ip>
  ping ipv6 (-c <1-1000>|-s <20-9600>|-a <ipv6>|-m <number>|-vpn-instance <vpn>)… <ipv6> [-i <interface>]
  ping lsp (-c <1-1000>|-s <number>|-a <ip>|-h <1-255>|-m <number>|-t <number>|-v)… ip <ip> <length>
  save [all] [<name>]
  save logfile
  screen-length <0-512> temporary
  test-aaa <name> <name> {radius-template|hwtacacs-template} <name> [chap|pap]
  tracert (-a <ip>|-m <1-255>|-f <number>|-p <number>|-q <number>|-w <number>|-vpn-instance <vpn>|-name)… <ip>
  tracert <host>
  tracert ipv6 (-a <ipv6>|-m <1-255>)… <ipv6>
  tracert lsp (-a <ip>|-h <1-255>|-t <number>)… ip <ip> <length>
  undo screen-length temporary
```

## User view <...> (62)

```text
  arp-ping {ip <ip> [interface <interface>]|mac <mac> [<text>]}
  cd [<name>]
  clock datetime <hh:mm:ss> <name>
* clock daylight-saving-time <text>
  clock timezone <name> {add|minus} <0-13>
  clock timezone <name> {add|minus} <hh:mm:ss>
  compare configuration [<text>]
  copy <name> <name>
  cut access-user {all|interface <interface>|mac-address <mac>|username <name>}
  debugging <text>
  delete [/unreserved] [/force] <name>
  dir [<name>]
  format <name>
  free user-interface {<0-20>|vty <0-20>|console 0}
  ftp <ip> [<number>]
  hrp switch {active|standby}
  hrp sync {config|connection-status}
  language-mode {chinese|english}
  lock
  more <name>
  nslookup [<name>] <name>
  pwd
  quit
  reboot [fast]
  refresh bgp <text>
  rename <name> <name>
  reset arp {all|dynamic|interface <interface>}
  reset bgp <text>
  reset bgp {dampening|flap-info} [<text>]
  reset counters interface [<interface>]
  reset firewall session table [<text>]
  reset ip netstream {cache|statistics}
  reset mac-address
  reset nat session {all|<text>}
  reset ospf [<1-65535>] {process|counters} [<text>]
  reset qos {car|queue} statistics interface <interface> [inbound|outbound]
  reset saved-configuration
  reset traffic policy statistics <text>
  reset {acl counter {all|<number>}|traffic-filter statistics [<text>]}
  reset {isis|rip|vrrp|stp|counters|traffic|dhcp|ip|ike|ipsec|pppoe-server|logbuffer|recycle-bin|acl} [<text>]
  reset {security-policy counter rule all|firewall {statistic|statistics|server-map|blacklist} [<text>]}
  reset {trapbuffer|ipv6|mpls|stack|vlan|lacp|garp|gvrp|multicast|pim|igmp|igmp-snooping|ospfv3|ripng|radius-server|hwtacacs-server|hrp|bfd|keepalive|nhrp|l2tp|lldp|ndp|arp-suppress|cpu-defend|port-mirroring|tcp|udp|icmp|access-user|capwap|ap|station|wlan} [<text>]
  run <text>
  schedule reboot {at <hh:mm> [<name>]|delay <name>}
  send {all|vty <0-20>|<0-20>}
  startup saved-configuration <name>
* startup system-software <name>
  stelnet [-a <ip>] <ip> [<number>]
  super [<0-15>]
  system-view
  system-view immediately
  telnet [-a <ip>] <ip> [<number>]
  terminal {monitor|logging|debugging|trapping}
  tftp <ip> {get|put} <name> [<name>]
  undo clock timezone
  undo debugging <text>
  undo mac-address [<text>]
  undo schedule reboot
  undo terminal {monitor|logging|debugging|trapping}
  {mkdir|rmdir} <name>
  {ssh|sftp|scp} <text>
* {undelete|zip|unzip|execute|patch|upgrade|license|fixdisk|trace|kill|local-user|hwtacacs-user|check|bootrom|firmware|installfeature|attach|slot} [<text>]
```

## System view [...] (664)

```text
  aaa
* access-user <text>
  acl [number] <2000-4999> [match-order {auto|config}]
  acl ipv6 {[number] <2000-3999>|name <name> [basic|advance|<2000-3999>]} [match-order {auto|config}]
  acl name <name> [basic|advance|link|<2000-4999>] [match-order {auto|config}]
* acl threshold-alarm <text>
* anti-ddos <text>
* api
~ application name <name>
~ arp anti-attack <text>
  arp detection enable
  arp expire-time <1-62640>
~ arp gratuitous-arp <text>
  arp ip-conflict-detect enable
~ arp learning <text>
~ arp optimized-reply disable
~ arp proxy enable
~ arp speed-limit <text>
  arp static <ip> <mac> [vid <1-4094> [interface <interface>]]
~ arp validate <text>
* arp-suppress enable
~ as-notation plain
* assign <text>
* assign forward nvo3 <text>
* attack-defend <text>
  auth-policy
  authentication mode {common|unified}
  authentication-profile name <name>
~ auto-defend <text>
* autoconfig enable
  bfd
* bfd <name> bind peer-ip {<ip>|default-ip} (interface <interface>|source-ip <ip>)… [auto]
  bgp <as>
* bridge <text>
  bridge-domain <1-16777215>
~ capwap dtls <text>
  capwap source {interface <interface>|ip-address <ip>}
~ capwap {echo|control-link-priority|message-integrity} <text>
~ cfm enable
~ cfm md <name>
  clock timezone <name> {add|minus} <0-13>
  clock timezone <name> {add|minus} <hh:mm:ss>
  cluster <text>
  cluster enable
* configuration <text>
* cpe <text>
~ cpu-defend policy <name>
~ cpu-defend-policy <name> [global]
~ css {enable|id <number>|priority <number>|mode {lpu|css-card}}
* cwmp <text>
* dcn
~ decryption-policy
  dfs-group <1-16>
  dhcp enable
~ dhcp option82 <text>
~ dhcp relay <text>
~ dhcp server <text>
~ dhcp server detect
  dhcp server group <name>
  dhcp server ping <text>
~ dhcp snooping alarm <text>
~ dhcp snooping check <text>
  dhcp snooping enable
  dhcp snooping enable vlan <vlan-list>
  dhcp snooping enable {ipv4|ipv6}
  dhcp snooping max-user-number <number>
~ dhcp snooping over-vpls enable
~ dhcp snooping user-bind <text>
  dhcpv6 duid {ll|llt|<name>}
  dhcpv6 pool <name>
  dialer-rule
  dialer-rule <1-255> {ip {permit|deny}|acl <2000-3999>}
  diffserv domain <name>
  dns domain <name>
  dns proxy enable
  dns relay enable
  dns resolve
  dns server <ip>
  dns spoofing <ip>
~ dns transparent-policy
* domain <text>
  dot1x authentication-method {chap|pap|eap}
* dot1x dhcp-trigger
  dot1x enable [interface <text>]
  dot1x enable interface <interface> [to <interface>]
  dot1x free-ip <text>
  dot1x max-user <text>
  dot1x quiet-period
  dot1x timer <text>
  dot1x-access-profile name <name>
  drop <text>
  drop-profile <name>
  e-trunk <1-16>
~ efm enable
~ engine configuration commit
  erps ring <1-255>
  error-down auto-recovery cause <name> interval <30-86400>
* evpn
* evpn source-address <ip>
  evpn-overlay enable
* factory-configuration <text>
  firewall blacklist [item] {<ip>|source-ip <ip> [destination-ip <ip>]|destination-ip <ip>} [timeout <1-1000>]
  firewall blacklist enable
~ firewall defend <text>
~ firewall detect <text>
  firewall enable
~ firewall fragment-forward enable
~ firewall ids <text>
  firewall interzone <name> <name>
  firewall mac-binding <ip> <mac> [<text>]
  firewall mac-binding enable
  firewall packet-filter default {permit|deny} {all|interzone <name> <name> [direction {inbound|outbound}]}
  firewall session aging-time [service-set] {tcp|udp|icmp|http|ftp|dns|telnet|ssh|sip|rtsp|gre|esp} <1-65535>
* firewall session link-state check
~ firewall statistic <text>
  firewall zone <name>
  firewall zone [name] <name> [id <4-99>]
  firewall-nat session {tcp|udp|icmp|dns|ftp|http|sip|rtsp|fin-rst} aging-time <1-65535>
* fr <text>
  free-rule-template name <name>
  ftp acl <2000-3999>
  ftp server acl <2000-3999>
~ ftp server default-directory <text>
  ftp server enable
  ftp server port <21-55535>
~ ftp server source <text>
~ ftp source <text>
~ ftp timeout <number>
* geo-location <text>
  gvrp
  header <text>
~ healthcheck enable
~ healthcheck name <name>
* host collect protocol bgp
  hrp adjust bgp-cost enable
  hrp adjust ospf-cost enable
  hrp adjust ospfv3-cost enable
  hrp authentication-key [cipher] <name>
  hrp auto-sync [config|connection-status]
~ hrp auto-sync config static-route
~ hrp base config enable
~ hrp configuration check <name>
  hrp enable
~ hrp encryption enable
  hrp interface <interface> [remote <ip>]
~ hrp loadbalance-device
  hrp mirror session enable
~ hrp nat ports-segment {primary|secondary}
~ hrp nat resource {primary-group|secondary-group}
  hrp ospf-cost adjust-enable
  hrp preempt [delay <0-7200>]
  hrp standby-device
~ hrp timer hello <number>
  hrp track bfd-session <name>
  hrp track interface <interface>
  hrp track ip-link <name>
  hrp track vlan <name>
* hsb-group <number>
* hsb-service <number>
* hsb-service-type <text>
  http <text>
* http secure-server <text>
  http server enable
  hwtacacs-server template <name>
  icmp echo-reply send
  icmp host-unreachable send
~ icmp name <text>
  icmp name echo-reply send
  icmp name host-unreachable send
  icmp name port-unreachable send
  icmp name ttl-exceeded send
  icmp port-unreachable send
~ icmp rate-limit <text>
~ icmp receive
~ icmp redirect send
  icmp ttl-exceeded send
~ icmp-reply fast
  igmp
  igmp-snooping enable
~ ike local-name <name>
  ike peer <name> [v1|v2]
  ike proposal <1-99>
~ info-center channel <0-9> name <name>
  info-center enable
~ info-center filter-id <text>
  info-center logbuffer [channel <name>] [size <0-1024>]
~ info-center logfile <text>
~ info-center logging suppress duplicates
  info-center loghost <ip> (channel <name>|facility <name>|port <1-65535>|source-ip <ip>|vpn-instance <vpn>|transport {tcp|udp}|language {english|chinese}|local-time|level <name>)…
  info-center loghost source <interface>
~ info-center max-logfile-number <number>
~ info-center rate-limit <text>
  info-center source <name> channel <name> (log|trap|debug|state {on|off}|level <name>)…
~ info-center statistic-suppress enable
~ info-center timestamp {log|trap|debugging} <text>
  info-center trapbuffer [channel <name>] [size <0-1024>]
~ info-center {console|monitor|snmp|logfile} channel <name>
  interface <interface> [mode l2]
  interface range <interface> to <interface>
  ip address-set <name> type {object|group}
  ip as-path-filter <name> {permit|deny} <text>
  ip community-filter [basic|advanced] <name> {permit|deny} (<community>|internet|no-advertise|no-export)…
  ip extcommunity-filter [basic|advanced] <name> {permit|deny} rt <community> [rt <community>]
  ip forward-broadcast
  ip host <name> <ip>
~ ip icmp <text>
  ip ip-prefix <name> [index <1-4294967295>] {permit|deny} <ip> <length> (greater-equal <0-32>|less-equal <0-32>)…
  ip ipv6-prefix <name> [index <1-4294967295>] {permit|deny} {<ipv6> <0-128>|<ipv6/len>} (greater-equal <0-128>|less-equal <0-128>)…
~ ip load-balance <text>
  ip local policy-based-route <name>
~ ip netstream aggregation <text>
~ ip netstream cache <text>
  ip netstream export host <ip> <1-65535>
~ ip netstream export source <text>
~ ip netstream export version <text>
~ ip netstream sampler <text>
~ ip netstream tcp-flag enable
~ ip netstream timeout <text>
~ ip option <text>
  ip pool <name>
  ip rd-filter <1-255> {permit|deny} <name>
  ip route-static <ip> <mask> <interface> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
  ip route-static <ip> <mask> <interface> <ip> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
  ip route-static <ip> <mask> <ip> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
  ip route-static <ip> <mask> vpn-instance <nvpn> <ip> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
~ ip route-static bfd <text>
  ip route-static default-preference <1-255>
  ip route-static vpn-instance <vpn> <ip> <mask> <interface> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
  ip route-static vpn-instance <vpn> <ip> <mask> <interface> <ip> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
  ip route-static vpn-instance <vpn> <ip> <mask> <ip> [public] (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
  ip route-static vpn-instance <vpn> <ip> <mask> vpn-instance <nvpn> <ip> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
~ ip route-static {frr|track} <text>
  ip rpf-route-static <ip> <mask> {<ip>|<interface> [<ip>]} [preference <1-255>]
  ip service-set <name> type {object|group} [<number>]
  ip source check user-bind enable
* ip tunnel mode vxlan
  ip urpf {strict|loose} [allow-default-route]
  ip vpn-instance <name>
  ip-link <1-255> destination <ip> (interface <interface>|mode {icmp|arp}|timer <number>)…
  ip-link check enable
  ip-link name <name>
~ ipsec df-bit {clear|copy|set}
~ ipsec fragmentation before-encryption
~ ipsec invalid-spi-recovery enable
  ipsec policy <name> <1-10000> isakmp template <name>
  ipsec policy <name> <1-10000> {manual|isakmp}
  ipsec policy-template <name> <1-10000>
~ ipsec profile <name>
  ipsec proposal <name>
~ ipsec sa global-duration <text>
  ipv6
~ ipv6 icmp-error <text>
~ ipv6 nd <text>
  ipv6 route-static <ipv6/len> <interface> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
  ipv6 route-static <ipv6/len> <interface> <ipv6> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
  ipv6 route-static <ipv6/len> <ipv6> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
  ipv6 route-static <ipv6> <0-128> <interface> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
  ipv6 route-static <ipv6> <0-128> <interface> <ipv6> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
  ipv6 route-static <ipv6> <0-128> <ipv6> (preference <1-255>|tag <1-4294967295>|permanent|track bfd-session <bfd>|track nqa <name> <name>|track ip-link <ipl>)… [description <text>]
* isdn <text>
  isis [<1-65535>] [vpn-instance <vpn>]
~ isp name <name>
* keep-alive <text>
  keychain <name> [mode {absolute|periodic daily|periodic weekly}]
~ l2tp domain <text>
  l2tp enable
  l2tp-group <1-1000>
* lacp e-trunk <text>
  lacp priority <0-65535>
* license <text>
  lldp enable
~ lldp fast-count <number>
  lldp management-address <ip>
~ lldp mdn enable
~ lldp message-transmission <text>
~ lldp restart-delay <number>
  lnp disable
~ load-balance-profile <name>
* local-user <text>
* log type <text>
  loop-detection <text>
  loopback-detect enable
  loopback-detect packet vlan <text>
  loopback-detect recovery-time <number>
  mac-access-profile name <name>
  mac-address aging-time <0-1000000>
  mac-address blackhole <mac> [vlan <1-4094>]
  mac-address flapping detection
~ mac-address learning <text>
  mac-address static <mac> <interface> vlan <1-4094>
~ mac-address threshold-alarm <text>
~ mac-address trap <text>
  mac-authen [interface <text>]
  mac-authen domain <name>
  mac-authen interface <interface> [to <interface>]
  mac-authen timer <text>
  mac-authen username <text>
* mld-snooping enable
  monitor-link group <1-48>
  mpls
  mpls l2vpn
  mpls ldp
  mpls ldp remote-peer <name>
  mpls lsr-id <ip>
  msdp
~ multi-interface
* multicast ipv6 routing-enable
  multicast routing-enable
~ multicast {load-splitting|oversize-forwarding|forwarding-table|layer-3|mtrace|cac|invalid-packet} [<text>]
* multicast-vlan <text>
  nat address-group <0-255> <ip> <ip>
  nat address-group <name> [<0-65535>]
  nat alg {all|ftp|dns|sip|rtsp} enable
~ nat dns-map <text>
  nat filter-mode <name>
~ nat mapping-mode <text>
~ nat overlap-address <text>
  nat server [<name>] [<0-1023>] [zone <name>] protocol {tcp|udp|icmp} global <ip> [<name>] inside <ip> [<name>] [no-reverse]
  nat server [<name>] [<0-1023>] global <ip> inside <ip> [no-reverse]
  nat session {tcp|udp|icmp|dns|ftp|http|sip|rtsp|fin-rst} aging-time <1-65535>
  nat static global <ip> inside <ip> [netmask <mask>]
  nat static protocol {tcp|udp} global {<ip>|current-interface|interface <interface>} <name> inside <ip> [<name>] [<text>]
  nat-policy
  nat-policy interzone <name> <name> {inbound|outbound}
* nat64 enable
* ndp <text>
  ndp enable
* netconf enable
~ netstream <text>
~ nhrp <text>
  nqa test-instance <name> <name>
* ntdp <text>
  ntdp enable
  ntp-service access peer <2000-2999>
  ntp-service access query <2000-2999>
  ntp-service access server <2000-2999>
  ntp-service access synchronization <2000-2999>
  ntp-service authentication enable
  ntp-service authentication-keyid <1-4294967295> authentication-mode {md5|hmac-sha256} [cipher|plain] <name>
~ ntp-service broadcast-timeout <text>
  ntp-service enable
  ntp-service refclock-master [<ip>] [<1-15>]
  ntp-service reliable authentication-keyid <1-4294967295>
  ntp-service server disable
  ntp-service source-interface <interface>
  ntp-service unicast-peer <ip> [<text>]
  ntp-service unicast-server <ip> (authentication-keyid <1-4294967295>|source-interface <interface>|preference|version <1-4>)…
~ ntp-service {multicast-server|max-dynamic-sessions|kod-enable|discard|server-source|in-interface} [<text>]
  observe-port [<1-8>] interface <interface>
  observing-port <1-8> interface <interface>
  ospf [<1-65535>] (router-id <ip>|vpn-instance <vpn>)…
* ospf valid-ttl-hops <text>
  ospfv3 [<1-65535>]
~ password-policy
* pcp enable
  pim
~ pki <text>
  pki {realm|entity} <name>
~ poe <text>
  policy interzone <name> <name> {inbound|outbound}
  policy-based-route
  policy-based-route <name> {permit|deny} node <0-65535>
  port-group <name>
  port-group group-member <interface> [to <interface>] [<interface>] [<interface>] [<interface>]
~ port-isolate mode {l2|all}
  portal free-rule <text>
  portal local-server https <text>
  portal local-server ip <ip>
  portal quiet-period
  portal-access-profile name <name>
* pppoe-server <text>
~ profile type <name> name <name>
  profile type url-filter name <name>
  qos car <name> cir <8-4294967295> [pir <8-4294967295>] [cbs <1-4294967295>] [pbs <1-4294967295>] [<text>]
~ qos local-precedence-queue-map <text>
  qos map-table {dot1p-dot1p|dot1p-dp|dot1p-dscp|dot1p-lp|dscp-dot1p|dscp-dp|dscp-dscp|dscp-lp|exp-exp}
~ qos overhead layer {link|physics}
  qos queue-profile <name>
  qos schedule-profile <name>
~ qos sred <text>
~ qos user-queue <text>
~ quota-policy
  radius-server template <name>
~ radius-server {authorization <ip> <text>|dead-interval <number>|dead-count <number>|detect-cycle <number>|session-manage <text>}
~ resource-class <name>
  rip [<1-65535>] [vpn-instance <vpn>]
  ripng [<1-65535>]
~ route recursive-lookup <text>
  route-policy <name> {permit|deny} node <0-65535>
  router id <ip>
  rrpp domain <1-64>
  rrpp enable
* rsa peer-public-key <name> [encoding-type {der|openssh|pem}]
  run <text>
* schedule <text>
  security-policy
* set <text>
~ sflow <text>
~ sftp <text>
~ sftp client <text>
* slb enable
  smart-link group <1-48>
* snetconf server enable
  snmp-agent
  snmp-agent acl <2000-2999>
~ snmp-agent blacklist ip-block disable
  snmp-agent community complexity-check disable
  snmp-agent community {read|write} [cipher|simple] <name> (mib-view <name>|acl <2000-2999>)…
~ snmp-agent extend error-code enable
  snmp-agent group v3 <name> [authentication|privacy|noauthentication] (read-view <name>|write-view <name>|notify-view <name>|acl <2000-2999>)…
~ snmp-agent inform <text>
~ snmp-agent local-engineid <name>
  snmp-agent mib-view {included|excluded} <name> <text>
~ snmp-agent packet max-size <number>
  snmp-agent sys-info {contact <text>|location <text>|version {all|(v1|v2c|v3)…}}
  snmp-agent target-host [host-name <name>] trap-hostname <name> address <ip> [udp-port <0-65535>] <text>
  snmp-agent target-host {trap|inform} address udp-domain <ip> [udp-port <0-65535>] [source <interface>] [vpn-instance <name>] params securityname [cipher|simple] <name> [v1|v2c|v3 [authentication|privacy]]
  snmp-agent trap enable [<text>]
  snmp-agent trap {source <interface>|queue-size <number>|life <number>|type <name>}
  snmp-agent udp-port <number>
  snmp-agent usm-user v3 <name> [<name>] [authentication-mode {md5|sha|sha2-256} [cipher|simple] <name> [privacy-mode {des56|aes128|aes192|aes256|3des168} [cipher|simple] <name>]]
  snmp-agent usm-user v3 <name> {group <name>|authentication-mode {md5|sha|sha2-256} [[cipher|simple] <name>]|privacy-mode {aes128|aes192|aes256|des56} [[cipher|simple] <name>]|acl <2000-2999>}
  ssh authentication-type default {password|rsa|all}
~ ssh client <text>
~ ssh client cipher <text>
  ssh client first-time enable
  ssh client-source -i <interface>
  ssh server acl <2000-3999>
~ ssh server authentication-retries <1-5>
~ ssh server cipher <text>
~ ssh server compatible-ssh1x enable
  ssh server enable
~ ssh server hmac <text>
~ ssh server keepalive disable
~ ssh server key-exchange <text>
~ ssh server login-failed <text>
  ssh server permit interface <interface>
  ssh server port <21-55535>
~ ssh server rekey-interval <0-24>
~ ssh server timeout <1-120>
  ssh server-source -i <interface>
  ssh user <name> 
  ssh user <name> authentication-type {password|rsa|password-rsa|all|dsa|ecc}
  ssh user <name> service-type {stelnet|sftp|all}
  ssh user <name> {sftp-directory|authorization-cmd|assign} <text>
  ssh user default-authentication-type {password|all}
* ssl policy <name>
* ssl vpn enable
~ stack reserved-vlan <number>
~ stack {slot <number> priority <1-255>|slot <number> renumber <number>|enable}
  static-lsp egress <name> [incoming-interface <interface>] in-label <16-1023> [lsrid <ip> tunnel-id <number>]
  static-lsp ingress <name> destination <ip> <length> {nexthop <ip>|outgoing-interface <interface> [nexthop <ip>]} out-label <0-1048575>
  static-lsp transit <name> [incoming-interface <interface>] in-label <16-1023> {nexthop <ip>|outgoing-interface <interface> [nexthop <ip>]} out-label <0-1048575>
  stelnet [-a <ip>] <ip> [<number>]
  stelnet server enable
  stp [instance <0-4094>] priority <0-61440>
  stp [instance <0-4094>] root {primary|secondary}
  stp bpdu-protection
  stp bridge-diameter <2-7>
~ stp compliance {auto|dot1s|legacy}
~ stp converge {fast|normal}
  stp disable
  stp edged-port default
  stp enable
~ stp flush disable
  stp max-hops <1-40>
  stp mode {stp|rstp|mstp}
  stp pathcost-standard {dot1t|dot1d-1998|legacy}
* stp process <number>
  stp region-configuration
* stp tc-notify process 0
  stp tc-protection
~ stp tc-protection interval <number>
~ stp tc-protection threshold <number>
  stp timer forward-delay <400-3000>
  stp timer hello <100-1000>
  stp timer max-age <600-4000>
  sysname <text>
~ tcp <text>
  telnet client-source -i <interface>
  telnet server acl <2000-3999>
  telnet server enable
  telnet server port <21-55535>
  telnet server-source -i <interface>
  time-range <name> {<hh:mm> to <hh:mm> {working-day|daily|off-day|(Mon|Tue|Wed|Thu|Fri|Sat|Sun)…}|from <text>}
  traffic behavior <name>
  traffic classifier <name> [operator {and|or}]
  traffic policy <name> [match-order {config|auto}]
  traffic-filter [vlan <1-4094>] {inbound|outbound} {acl {[ipv4] <2000-4999>|name <name>}|<2000-4999>}
  traffic-limit inbound acl {[name] <name>} [rule <number>] cir <8-4294967295> [pir <8-4294967295>] [cbs <number>] [pbs <number>] [<text>]
  traffic-limit outbound acl {[name] <name>} [rule <number>] cir <8-4294967295> [pir <8-4294967295>] [cbs <number>] [pbs <number>] [<text>]
  traffic-mirror inbound acl {[name] <name>} [rule <number>] to observe-port [<1-8>]
  traffic-mirror outbound acl {[name] <name>} [rule <number>] to observe-port [<1-8>]
  traffic-policy
  traffic-policy <name> global inbound
  traffic-policy <name> global outbound
  traffic-redirect inbound acl {[name] <name>} [rule <number>] {ip-nexthop <ip>|interface <interface>|cpu}
  traffic-remark inbound acl {[name] <name>} [rule <number>] {dscp <name>|ip-precedence <0-7>|8021p <0-7>|local-precedence <name>|vlan-id <1-4094>|destination-mac <mac>}
  traffic-remark outbound acl {[name] <name>} [rule <number>] {dscp <name>|ip-precedence <0-7>|8021p <0-7>|local-precedence <name>|vlan-id <1-4094>|destination-mac <mac>}
  traffic-secure inbound acl {[name] <name>} [rule <number>]
  traffic-secure outbound acl {[name] <name>} [rule <number>]
  traffic-statistic inbound acl {[name] <name>} [rule <number>] [by-bytes]
  traffic-statistic outbound acl {[name] <name>} [rule <number>] [by-bytes]
* transceiver <text>
  tunnel-policy <name>
  undo acl ipv6 {all|[number] <2000-3999>|name <name>}
  undo acl {[number] <2000-4999>|name <name>|all}
  undo auth-policy
  undo authentication-profile name <name>
  undo bfd
  undo bfd <name>
  undo bgp [<as>]
  undo bridge-domain <1-16777215>
  undo capwap source [<text>]
* undo dcn
  undo dfs-group <1-16>
  undo dhcp enable
  undo dhcpv6 pool <name>
  undo dot1x-access-profile name <name>
  undo drop-profile <name>
  undo e-trunk <1-16>
  undo erps ring <1-255>
  undo firewall blacklist item [source-ip|destination-ip] <ip>
  undo firewall packet-filter default permit all
  undo firewall zone <name>
  undo firewall zone name <name>
  undo free-rule-template name <name>
  undo ftp server enable
  undo hrp auto-sync [config|connection-status]
  undo hrp interface [<text>]
  undo hwtacacs-server template <name>
  undo icmp echo-reply send
  undo icmp host-unreachable send
  undo icmp name echo-reply send
  undo icmp name host-unreachable send
  undo icmp name port-unreachable send
  undo icmp name ttl-exceeded send
  undo icmp port-unreachable send
  undo icmp ttl-exceeded send
  undo ike {proposal|peer} <name>
  undo info-center enable
  undo interface <interface>
  undo ip community-filter <name>
  undo ip extcommunity-filter <name>
  undo ip ip-prefix <name> [index <number>]
  undo ip ipv6-prefix <name> [index <number>]
  undo ip pool <name>
  undo ip route-static <ip> <mask> [<interface>] [<ip>] [<text>]
  undo ip route-static all
  undo ip route-static vpn-instance <vpn> {all|<ip> <mask> [<text>]}
  undo ip service-set <name>
~ undo ip source-route
  undo ip vpn-instance <name>
  undo ip-link name <name>
  undo ipsec policy <name> [<1-10000>]
  undo ipsec policy-template <name> [<1-10000>]
  undo ipsec profile <name>
  undo ipsec proposal <name>
  undo ipv6 route-static {<ipv6> <0-128>|<ipv6/len>} [<text>]
  undo isis <1-65535>
  undo keychain <name>
  undo l2tp-group <1-1000>
  undo mac-access-profile name <name>
  undo mac-address [<text>]
  undo monitor-link group <1-48>
  undo mpls
  undo mpls l2vpn
  undo mpls ldp
  undo mpls ldp remote-peer <name>
  undo msdp
  undo multicast routing-enable
  undo nat address-group <0-255>
  undo nat server <name>
* undo negotiation <text>
  undo ospf <1-65535>
  undo ospfv3 <1-65535>
  undo pim
  undo pki {realm|entity} <name>
  undo policy-based-route
  undo policy-based-route <name> [node <0-65535>]
  undo port-group <name>
  undo portal-access-profile name <name>
  undo profile type url-filter name <name>
  undo qos queue-profile <name>
  undo qos schedule-profile <name>
  undo radius-server template <name>
  undo rip <1-65535>
  undo ripng <1-65535>
  undo route-policy <name> [node <0-65535>]
  undo rrpp domain <1-64>
  undo smart-link group <1-48>
  undo snmp-agent
  undo ssh user <name>
  undo stelnet server enable
  undo stp [instance <0-4094>] priority
  undo stp [instance <0-4094>] root
  undo stp bridge-diameter
  undo stp enable
  undo stp mode
  undo stp region-configuration
  undo sysname
  undo telnet server enable
  undo time-range <name> [<text>]
  undo traffic {classifier|behavior|policy} <name>
  undo traffic-filter [vlan <1-4094>] {inbound|outbound} [<text>]
  undo traffic-limit inbound acl [name] <name> [<text>]
  undo traffic-limit outbound acl [name] <name> [<text>]
  undo traffic-mirror inbound acl [name] <name> [<text>]
  undo traffic-mirror outbound acl [name] <name> [<text>]
  undo traffic-policy
  undo traffic-policy [<name>] global inbound
  undo traffic-policy [<name>] global outbound
  undo traffic-redirect inbound acl [name] <name> [<text>]
  undo traffic-remark inbound acl [name] <name> [<text>]
  undo traffic-remark outbound acl [name] <name> [<text>]
  undo traffic-secure inbound acl [name] <name> [<text>]
  undo traffic-secure outbound acl [name] <name> [<text>]
  undo traffic-statistic inbound acl [name] <name> [<text>]
  undo traffic-statistic outbound acl [name] <name> [<text>]
  undo tunnel-policy <name>
  undo user-bind static (ip-address <ip>|mac-address <mac>|interface <interface>|vlan <1-4094>)…
  undo vlan <1-4094>
  undo vlan batch <vlan-list>
  undo vlan pool <name>
  undo vsi <name>
  undo web-auth-server <name>
* undo web-manager security enable
* update <text>
* uplink <text>
  url-filter profile name <name>
* url-template name <name>
  urpf slot <number>
  user-bind static (ip-address <ip>|mac-address <mac>|interface <interface>|vlan <1-4094>)…
  user-interface maximum-vty <0-15>
  user-interface vty <0-20> [<0-20>]
  user-interface {console|con} 0
~ user-manage <text>
* v-gateway <text>
  vcmp authentication sha2-256 password <name>
  vcmp device-id <name>
  vcmp domain <name>
  vcmp role {server|client|silent|transparent}
  vlan <1-4094>
  vlan batch <vlan-list>
  vlan pool <name>
* vlan precedence <text>
* vlan reserved <text>
  voice-vlan mac-address <mac> mask <mac> [description <text>]
~ vrrp <text>
  vsi <name> [static|auto|bd-mode]
~ vsys enable
~ vsys name <name>
* vxlan tunnel-status track <text>
* warranty <text>
  web-auth-server <name>
~ web-manager <text>
  wlan [ac]
* wlan ac protect <text>
~ wlan-ap <text>
* x25 <text>
* zero-touch-provisioning <text>
  {rsa|dsa|ecc} local-key-pair create
  {rsa|dsa|ecc} local-key-pair destroy
  {ssh|sftp|scp} <text>
```

## Interface (588)

```text
~ admin-vrrp <text>
  alias <text>
* am <text>
~ anti-ddos flow-statistic enable
~ arp <text>
~ arp anti-attack <text>
  arp anti-attack check user-bind check-item {ip-address|mac-address|vlan}
  arp anti-attack check user-bind enable
  arp broadcast enable
~ arp broadcast-detect enable
~ arp collect host enable
  arp detection trusted
  arp distribute-gateway enable
  arp expire-time <number>
~ arp generate-rd-table enable
~ arp learning strict
  arp-proxy enable
  arp-proxy inner-sub-vlan-proxy enable
  arp-proxy inter-sub-vlan-proxy enable
  authentication dot1x
  authentication guest-vlan <number>
  authentication mac-authen
  authentication portal
  authentication restrict-vlan <number>
  authentication-profile <name>
  bandwidth <number>
* bandwidth {ingress|egress} <text>
  baudrate <number>
~ bfd <text>
  bpdu disable
  bpdu enable
~ bpdu-tunnel <text>
  bridge-domain <1-16777215>
  broadcast-suppression {<0-100>|packets <0-148810000>|cir <0-100000000> [cbs <number>]}
~ carrier <text>
~ cfm <text>
  clock {rate|cpu-fast-sync} [<number>]
  combo-port {auto|copper|fiber}
  control-vid <1-4094> {dot1q-termination|qinq-termination} [rt-protocol]
~ crc {16|32|none}
~ damping time <number>
  description <text>
  destination {<ip>|<ipv6>}
~ detect <name>
~ device transceiver <text>
  dfs-group <1-16> m-lag <1-2048>
~ dhcp client <text>
~ dhcp client enable
~ dhcp option82 <text>
~ dhcp relay <text>
  dhcp relay server-ip <ip>
  dhcp relay server-select <name>
  dhcp select {global|interface|relay}
~ dhcp server <text>
  dhcp server dns-list <ip> [<ip>] [<ip>] [<ip>]
  dhcp server domain-name <name>
  dhcp server excluded-ip-address <ip> [<ip>]
  dhcp server lease {day <0-999> [hour <0-23> [minute <0-59>]]|unlimited}
  dhcp server static-bind ip-address <ip> mac-address <mac>
~ dhcp snooping <text>
~ dhcp snooping check <text>
  dhcp snooping enable
  dhcp snooping max-user-number <1-4096>
  dhcp snooping trusted
* dhcpv6 <text>
  dhcpv6 relay destination <ipv6>
  dhcpv6 server <name> [allow-hint|preference <number>|rapid-commit|unicast]
  dialer bundle <1-255>
~ dialer timer <text>
  dialer user <name>
  dialer {enable-circular|number <name>}
  dialer-group <1-255>
* dialer-route <text>
  dot1q termination vid <1-4094>
  dot1x authentication-method {chap|pap|eap}
  dot1x enable
  dot1x max-user <number>
  dot1x port-control {auto|authorized-force|unauthorized-force}
  dot1x port-method {mac|port}
  dot1x reauthenticate
  dot1x timer <text>
  duplex {full|half}
  e-trunk <1-16>
  e-trunk mode {auto|force-master|force-backup}
~ eee enable
~ efm <text>
~ enable snmp trap updown
* encapsulation {dot1q [vid <1-4094>]|untag|default|qinq vid <1-4094> ce-vid <1-4094>}
~ energy-efficient-ethernet enable
  erps ring <1-255> [rpl {owner|neighbour}]
  eth-trunk <0-63>
  eth-trunk <0-63> mode {active|passive}
~ firewall defend <text>
  firewall packet-filter <2000-3999> {inbound|outbound}
~ flow-control
  fr dlci <16-1007>
  fr inarp
  fr interface-type {dce|dte|nni}
  fr lmi type {ansi|nonstandard|q933a}
  fr map ip <ip> <16-1007> [broadcast]
* gateway <ip>
  gre checksum
  gre key [cipher|plain] <name>
  gvrp
  gvrp registration {normal|fixed|forbidden}
* healthcheck <name>
  hrp track {active|standby|master|slave}
  icmp echo-reply send
  icmp host-unreachable send
  icmp name echo-reply send
  icmp name host-unreachable send
  icmp name port-unreachable send
  icmp name ttl-exceeded send
  icmp port-unreachable send
~ icmp rate-limit <text>
~ icmp receive
~ icmp redirect send
  icmp ttl-exceeded send
~ icmp-reply fast
  igmp enable
  igmp group-policy <2000-3999> [<1-3>]
~ igmp lastmember-queryinterval <number>
  igmp limit <1-32000> [except <number>]
~ igmp max-response-time <number>
~ igmp on-demand
~ igmp prompt-leave [<text>]
~ igmp proxy
~ igmp require-router-alert
~ igmp robust-count <number>
~ igmp send-router-alert
~ igmp ssm-mapping enable
  igmp static-group <ip> [source <ip>]
~ igmp timer <text>
  igmp version <1-3>
~ igmp-snooping fast-switch enable
  igmp-snooping group-limit <1-4096> vlan <vlan-list>
~ igmp-snooping learning vlan <vlan-list>
~ igmp-snooping static-router-port vlan <vlan-list>
~ ip accounting <text>
  ip address <ip> <mask> [sub]
  ip address dhcp-alloc
  ip address ppp-negotiate
  ip address unnumbered interface <interface>
  ip binding vpn-instance <name>
~ ip fast-forwarding
  ip forward-broadcast [acl <number>]
  ip netstream inbound
  ip netstream outbound
~ ip netstream sampler <text>
  ip policy-based-route <name>
~ ip redirects
  ip source check user-bind check-item <text>
  ip source check user-bind enable
~ ip tcp <text>
~ ip unreachables
~ ip verify <text>
  ip-subnet-vlan enable [priority]
  ipsec policy <name>
  ipsec profile <name>
  ipv6 address <ipv6/len> [eui-64]
  ipv6 address <ipv6> <0-128>
  ipv6 address <ipv6> link-local
  ipv6 address auto global
  ipv6 address auto link-local
* ipv6 address auto {dhcp|global dhcp}
  ipv6 enable
  ipv6 mtu <number>
~ ipv6 nd <text>
  ipv6 nd autoconfig managed-address-flag
  ipv6 nd autoconfig other-flag
  ipv6 nd ra halt
~ ipv6 tcp <text>
~ ipv6 verify <text>
  isis authentication-mode keychain <name>
  isis authentication-mode {simple [plain|cipher] <name>|{md5|hmac-md5|hmac-sha256} [<1-255> [plain|cipher] <name>]|null}
~ isis bfd {enable|static|block}
  isis circuit-level {level-1|level-2|level-1-2}
  isis circuit-type p2p
  isis cost <1-16777214> [level-1|level-2]
~ isis dis-name <name>
  isis dis-priority <0-127> [level-1|level-2]
  isis enable [<1-65535>]
  isis ipv6 cost <1-16777214> [level-1|level-2]
  isis ipv6 enable [<1-65535>]
  isis ldp-sync
~ isis mesh-group <text>
~ isis padding-hello
~ isis peer hold-max-cost
~ isis ppp-negotiation {2-way|3-way}
  isis silent [advertise-zero-cost]
~ isis small-hello
  isis suppress-reachability
~ isis tag-value <number>
~ isis timer <text>
~ jumboframe enable <number>
  keepalive [period <1-32767> [retry-times <1-255>]]
  l2 binding vsi <name>
~ l2-multicast static-group group-address <ip> vlan <vlan-list>
~ l2protocol-tunnel <text>
* l2tp <text>
  l2tp-auto-client enable
~ lacp dampening <text>
~ lacp force-up
~ lacp mixed-rate link enable
  lacp preempt {enable|delay <10-180>}
  lacp priority <0-65535>
~ lacp selected {priority|speed}
  lacp timeout {fast|slow}
  least active-linknumber <1-8>
  link-group <number>
  link-protocol {ppp|hdlc|fr [ietf|nonstandard]}
  lldp admin-status {tx|rx|txrx}
  lldp enable
~ lldp tlv-disable <text>
~ lldp tlv-enable <text>
  load-balance {src-ip|dst-ip|src-dst-ip|src-mac|dst-mac|src-dst-mac}
~ load-bandwidth <number>
~ local-preference enable
* loop-detection <text>
~ loopback {internal|local}
  loopback-detect action {block|shutdown|trap|nolearn|quitvlan}
  loopback-detect enable
  loopback-detect packet vlan <text>
  mac-address <mac>
  mac-address learning disable [action {discard|forward}]
~ mac-address learning priority <number>
~ mac-address trap <text>
  mac-authen
  mac-authen domain <name>
  mac-authen max-user <number>
  mac-limit (maximum <0-32768>|action {discard|forward}|alarm {enable|disable})…
  mac-vlan enable
~ management-interface
  max active-linknumber <1-8>
~ max bandwidth-affected-linknumber <number>
  mirror to observe-port [<1-8>] {inbound|outbound|both}
* mld <text>
* mld enable
* mode l3
  mode {lacp-static|lacp-dynamic|lacp|manual} [load-balance]
  mpls
  mpls l2vc <ip> <1-4294967295> (raw|tagged|control-word|no-control-word|mtu <46-16352>|tunnel-policy <name>|secondary)…
  mpls ldp
~ mpls ldp timer <text>
  mpls ldp transport-address <interface>
~ mpls mtu <46-9600>
  mpls rsvp-te
  mpls te
  mpls te commit
  mpls te reserved-for-binding
  mpls te signal-protocol {rsvp-te|static|cr-static}
  mpls te tunnel-id <1-65535>
~ mpls te {bandwidth|path|priority|metric|backup|record-route|fast-reroute|bypass-tunnel|affinity|igp|timer|reoptimization|resv-style|retry|max-link-bandwidth|cost|link|bfd|hop-limit|protection|protected-interface} [<text>]
  mtu <46-9600>
~ mtu spread
  multicast boundary <ip> <mask>
~ multicast minimum-ttl <1-255>
~ multicast static-group group-address <ip> vlan <vlan-list>
~ multicast-suppression <number>
~ multicast-suppression {packets|cir} <text>
* nat <text>
* nat enable
  nat outbound <2000-3999> [address-group <0-255> [no-pat]|interface <interface>]
  nat server global <ip> inside <ip>
  nat server protocol {tcp|udp|icmp} global {current-interface|interface <interface>|<ip>} [<name>] inside <ip> [<name>] [<text>]
  nat static enable
  nat static global <ip> inside <ip> [netmask <mask>]
* nat static protocol <text>
  ndp enable
  negotiation auto
  nhrp authentication {simple|cipher} <name>
  nhrp entry <ip> <ip> [register] [track apn]
~ nhrp entry holdtime seconds <number>
~ nhrp entry multicast <text>
  nhrp entry multicast dynamic
~ nhrp group <text>
  nhrp network-id <1-4294967295>
  nhrp redirect
~ nhrp registration <text>
  nhrp shortcut
  ntdp enable
  ntp-service broadcast-client
  ntp-service broadcast-server [<text>]
  ntp-service disable
  ntp-service multicast-client [<ip>]
  ntp-service multicast-server [<ip>]
  ospf authentication-mode keychain <name>
  ospf authentication-mode {simple [plain|cipher] <name>|{md5|hmac-md5|hmac-sha256} [<1-255> [plain|cipher] <name>]|null}
~ ospf bfd <text>
  ospf bfd enable
  ospf cost <1-65535>
  ospf dr-priority <0-255>
  ospf enable [<1-65535>] area <area>
~ ospf enable snmp trap
~ ospf filter-lsa-out <text>
  ospf ldp-sync
~ ospf mpls-te <text>
  ospf mtu-enable
  ospf network-type {broadcast|nbma|p2mp|p2p}
  ospf p2mp-mask-ignore
  ospf smart-discover
  ospf suppress-reachability
  ospf timer dead <1-65535>
  ospf timer hello <1-65535>
~ ospf timer {retransmit|wait|poll} <number>
~ ospf trans-delay <number>
~ ospf valid-ttl-hops <text>
  ospfv3 <1-65535> area <area> [instance <0-255>]
  ospfv3 authentication-mode {simple [plain|cipher] <name>|{md5|hmac-md5|hmac-sha256} [<1-255> [plain|cipher] <name>]|null}
~ ospfv3 bfd enable
  ospfv3 cost <1-65535>
  ospfv3 dr-priority <0-255>
  ospfv3 mtu-ignore
  ospfv3 network-type {broadcast|nbma|p2mp|p2p}
  ospfv3 timer dead <1-65535>
  ospfv3 timer hello <1-65535>
  peer-link <1-1>
~ pim bfd <text>
  pim bsr-boundary
  pim dm
  pim hello-option dr-priority <0-4294967295>
~ pim hello-option {lan-delay|override-interval|holdtime|neighbor-tracking} [<number>]
~ pim holdtime <text>
* pim ipv6 {sm|dm}
  pim join-policy [asm|ssm] <2000-3999>
  pim neighbor-policy <2000-2999>
~ pim require-genid
  pim silent
  pim sm
~ pim state-refresh-capable
~ pim timer <text>
~ pim triggered-hello-delay <number>
* pip-source <ip> peer <ip> [<text>]
~ poe <text>
  port default vlan <1-4094>
  port discard tagged-packet
  port discard untagged-packet
* port forwarding disable
  port hybrid pvid vlan <1-4094>
  port hybrid {tagged|untagged} vlan {all|<vlan-list>}
* port inner-access <text>
  port link-type {access|trunk|hybrid|dot1q-tunnel}
  port link-type {negotiation-auto|negotiation-desirable}
~ port media type {copper|fiber}
  port mux-vlan enable
  port priority <0-7>
  port trunk allow-pass only-vlan <vlan-list>
  port trunk allow-pass vlan {all|<vlan-list>}
  port trunk pvid vlan <1-4094>
  port vlan-mapping vlan <vlan-list> map-vlan <1-4094>
  port vlan-stacking vlan <vlan-list> stack-vlan <1-4094>
~ port-auto-sleep enable
* port-group <name>
  port-isolate enable [group <1-64>]
  port-mirroring to observe-port <1-8> {inbound|outbound|both}
~ port-security aging-time <1-1440>
  port-security enable
  port-security mac-address sticky
  port-security mac-address sticky <mac> vlan <1-4094>
  port-security max-mac-num <1-4096>
  port-security protect-action {protect|restrict|shutdown}
* portal <text>
  portal local-server enable
  portswitch
  ppp authentication-mode {pap|chap} [pap|chap] [domain <name>]
  ppp chap password {cipher|simple} <name>
  ppp chap user <name>
  ppp ipcp default-route
  ppp ipcp dns <ip> [<ip>]
  ppp ipcp dns {request|admit-any}
~ ppp keepalive <text>
~ ppp lcp <text>
* ppp mp <text>
  ppp pap local-user <name> password {cipher|simple} <name>
~ ppp timer <text>
  pppoe-client dial-bundle-number <1-255> [on-demand] [<text>]
  pppoe-server bind virtual-template <0-1023>
  protocol-vlan vlan <1-4094> {all|<0-15> [to <0-15>]} [priority <0-7>]
~ qinq protocol <name>
  qinq termination pe-vid <1-4094> ce-vid <vlan-list>
  qinq vlan-translation enable
~ qos bandwidth <text>
  qos car <name> inbound
  qos car <name> outbound
  qos car inbound <name>
  qos car inbound [acl <2000-4999>|destination-ip-address <text>|source-ip-address <text>] cir <8-4294967295> [pir <8-4294967295>] [cbs <1-4294967295>] [pbs <1-4294967295>] [<text>]
  qos car outbound <name>
  qos car outbound [acl <2000-4999>|destination-ip-address <text>|source-ip-address <text>] cir <8-4294967295> [pir <8-4294967295>] [cbs <1-4294967295>] [pbs <1-4294967295>] [<text>]
  qos drr [<text>]
  qos gts [acl <2000-3999>] cir <8-4294967295> [cbs <number>] [<text>]
~ qos gts adaptation-profile <name>
  qos lr {cir <8-4294967295>|pct <1-100>} [cbs <number>] [outbound] [<text>]
  qos lr {inbound|outbound} [cir] <8-4294967295> [cbs <number>] [<text>]
~ qos phb marking {8021p|dscp} [enable]
  qos pq [<text>]
  qos queue <0-7> shaping cir <8-10000000> pir <8-10000000> [cbs <number> pbs <number>]
  qos queue <0-7> {wrr|drr|wfq} weight <0-127>
  qos queue-profile <name>
~ qos reserved-bandwidth pct <1-100>
  qos schedule-profile <name>
~ qos sred <text>
  qos wfq [<text>]
~ qos wred <name>
  qos wrr [<text>]
* redirect-reverse next-hop <ip>
  remote address {<ip>|pool <pool>}
  restart
* reverse-route next-hop <ip>
  rip authentication-mode keychain <name>
  rip authentication-mode {simple [plain|cipher] <name>|md5 {nonstandard|usual} [plain|cipher] <name> [<1-255>]}
~ rip bfd <text>
  rip metricin <0-15>
  rip metricout <1-15>
  rip poison-reverse
~ rip replay-protect <text>
  rip split-horizon
  rip summary-address <ip> <mask> [avoid-feedback]
  rip version {1|2} [broadcast|multicast]
  rip {output|input}
  ripng <1-65535> enable
  ripng metricin <0-15>
  ripng metricout <1-15>
  ripng poison-reverse
  ripng split-horizon
* service instance <text>
  service-manage enable
  service-manage {all|http|https|ping|ssh|snmp|telnet|netconf} {permit|deny}
~ set flow-stat interval <number>
  shutdown
  smart-link flush receive control-vlan <text>
  source <ip>
  source {<ip>|<ipv6>|<interface>}
  speed <name>
~ stack-port <name>
~ standby <text>
~ statistic enable [<name>]
  storm-control action {block|error-down|shutdown}
  storm-control enable {log|trap}
  storm-control interval <number>
  storm-control {broadcast|multicast|unicast} min-rate [percent|kbps|cir] <1-100000000> max-rate [percent|kbps|cir] <1-100000000>
  stp [instance <0-4094>] cost <1-200000000>
  stp [instance <0-4094>] port priority <0-240>
* stp binding process <text>
  stp bpdu-filter enable
~ stp compliance {auto|dot1s|legacy}
~ stp config-digest-snoop
  stp disable
  stp edged-port {enable|disable}
  stp enable
* stp enable vlan <text>
  stp loop-protection
  stp mcheck
~ stp no-agreement-check
  stp point-to-point auto
  stp point-to-point force-true
  stp root-protection
~ stp transmit-limit <number>
* stp vlan-spanning-tree <text>
  tcp adjust-mss <128-2048>
~ timer hold <number>
  traffic-filter {inbound|outbound} acl ipv6 {<2000-3999>|name <name>}
  traffic-filter {inbound|outbound} ipv6 acl {<2000-3999>|name <name>}
  traffic-filter {inbound|outbound} {acl {[ipv4] <2000-4999>|name <name>}|<2000-4999>}
  traffic-limit inbound acl {[name] <name>} [rule <number>] cir <8-4294967295> [pir <8-4294967295>] [cbs <number>] [pbs <number>] [<text>]
  traffic-limit outbound acl {[name] <name>} [rule <number>] cir <8-4294967295> [pir <8-4294967295>] [cbs <number>] [pbs <number>] [<text>]
  traffic-mirror inbound acl {[name] <name>} [rule <number>] to observe-port [<1-8>]
  traffic-mirror outbound acl {[name] <name>} [rule <number>] to observe-port [<1-8>]
  traffic-policy <name> inbound
  traffic-policy <name> outbound
  traffic-redirect inbound acl {[name] <name>} [rule <number>] {ip-nexthop <ip>|interface <interface>|cpu}
  traffic-remark inbound acl {[name] <name>} [rule <number>] {dscp <name>|ip-precedence <0-7>|8021p <0-7>|local-precedence <name>|vlan-id <1-4094>|destination-mac <mac>}
  traffic-remark outbound acl {[name] <name>} [rule <number>] {dscp <name>|ip-precedence <0-7>|8021p <0-7>|local-precedence <name>|vlan-id <1-4094>|destination-mac <mac>}
  traffic-secure inbound acl {[name] <name>} [rule <number>]
  traffic-secure outbound acl {[name] <name>} [rule <number>]
~ traffic-shaping <text>
  traffic-statistic inbound acl {[name] <name>} [rule <number>] [by-bytes]
  traffic-statistic outbound acl {[name] <name>} [rule <number>] [by-bytes]
  trunkport <interface> [to <interface>] [<interface>] [<interface>] [<interface>]
  trunkport <name> <name> to <name>
  trust upstream <name>
  trust {dscp|8021p}
  tunnel-protocol mpls te
  tunnel-protocol {gre [p2p|p2mp]|none|ipsec|ipv4-ipv6|ipv6-ipv4 [6to4|isatap]}
  undo dot1q termination vid <1-4094>
  undo encapsulation [<text>]
  undo eth-trunk
  undo fr inarp
  undo fr map ip <ip> <16-1007>
  undo icmp echo-reply send
  undo icmp host-unreachable send
  undo icmp name echo-reply send
  undo icmp name host-unreachable send
  undo icmp name port-unreachable send
  undo icmp name ttl-exceeded send
  undo icmp port-unreachable send
  undo icmp ttl-exceeded send
  undo ip address [<ip> <mask> [sub]]
  undo ip address dhcp-alloc
  undo ip address ppp-negotiate
  undo ip address unnumbered
  undo ip binding vpn-instance [<name>]
~ undo ip redirects
  undo ipv6 address <ipv6/len> [eui-64]
  undo ipv6 nd ra halt
  undo mac-limit [<text>]
  undo mode
  undo multicast boundary all
  undo nat outbound <2000-3999> [<text>]
  undo nat server <text>
  undo nat static [global <ip>] [<text>]
~ undo negotiation <text>
  undo negotiation auto
  undo nhrp entry <ip> [<text>]
  undo pim dm
  undo pim sm
  undo port default vlan
  undo port hybrid [tagged|untagged] vlan {all|<vlan-list>}
  undo port hybrid pvid vlan
  undo port link-type
  undo port trunk allow-pass vlan {all|<vlan-list>}
  undo port trunk pvid vlan
  undo portswitch
  undo protocol-vlan {all|vlan <1-4094> [all|<0-15>]}
  undo qos car inbound [<text>]
  undo qos car outbound [<text>]
  undo qos lr [inbound|outbound] [<text>]
  undo rip {output|input}
  undo service-manage enable
  undo shutdown
  undo source [<text>]
  undo stp [instance <0-4094>] cost
  undo stp [instance <0-4094>] port priority
  undo stp disable
  undo stp enable
  undo traffic-filter {inbound|outbound} [<text>]
  undo traffic-filter {inbound|outbound} {acl ipv6|ipv6 acl} [<text>]
  undo traffic-limit inbound acl [name] <name> [<text>]
  undo traffic-limit outbound acl [name] <name> [<text>]
  undo traffic-mirror inbound acl [name] <name> [<text>]
  undo traffic-mirror outbound acl [name] <name> [<text>]
  undo traffic-policy [<name>] inbound
  undo traffic-policy [<name>] outbound
  undo traffic-redirect inbound acl [name] <name> [<text>]
  undo traffic-remark inbound acl [name] <name> [<text>]
  undo traffic-remark outbound acl [name] <name> [<text>]
  undo traffic-secure inbound acl [name] <name> [<text>]
  undo traffic-secure outbound acl [name] <name> [<text>]
  undo traffic-statistic inbound acl [name] <name> [<text>]
  undo traffic-statistic outbound acl [name] <name> [<text>]
  undo trunkport <interface> [to <interface>]
  undo vni <1-16777215> [head-end peer-list [protocol bgp|<ip>]]
  undo vrrp vrid <1-255> [<text>]
  undo vrrp6 vrid <1-255> [<text>]
~ unicast-suppression <number>
~ unknown-unicast <text>
  urpf {strict|loose} [allow-default-route]
  vcmp disable
  virtualbaudrate <number>
  vlan-type dot1q <1-4094>
* vni <1-16777215> associate vpn-instance <name>
  vni <1-16777215> head-end peer-list {protocol bgp|<ip> [<ip>] [<ip>] [<ip>] [<ip>] [<ip>] [<ip>] [<ip>]}
* vni <1-16777215> mcast-group <ip>
  voice-vlan <2-4094> enable [include-untagged]
  voice-vlan legacy enable
  voice-vlan mode {auto|manual}
  voice-vlan remark-mode {vlan|mac-address}
  voice-vlan security enable
~ vrrp <text>
~ vrrp recover-delay <number>
  vrrp vrid <1-255> authentication-mode {md5|simple} [plain|cipher] <name>
  vrrp vrid <1-255> preempt-mode disable
  vrrp vrid <1-255> preempt-mode timer delay <0-3600>
  vrrp vrid <1-255> priority <1-254>
  vrrp vrid <1-255> timer advertise <1-255>
  vrrp vrid <1-255> track bfd-session [session-name] <name> [{reduced|increased} <1-255>]
  vrrp vrid <1-255> track interface <interface> [{reduced|increased} <1-255>]
  vrrp vrid <1-255> track nqa <name> <name> [reduced <1-255>]
  vrrp vrid <1-255> virtual-ip <ip>
  vrrp vrid <1-255> virtual-ip <ip> [<mask>] {active|standby|master|slave}
~ vrrp6 <text>
  vrrp6 vrid <1-255> preempt-mode disable
  vrrp6 vrid <1-255> preempt-mode timer delay <0-3600>
  vrrp6 vrid <1-255> priority <1-254>
  vrrp6 vrid <1-255> track interface <interface> [reduced <1-255>]
  vrrp6 vrid <1-255> virtual-ip <ipv6> [link-local]
  vxlan anycast-gateway enable
  web-auth-server <text>
  zone <name>
```

## VLAN (56)

```text
  access-vlan <vlan-list>
  aggregate-vlan
~ arp anti-attack <text>
  arp anti-attack check user-bind enable
~ broadcast-suppression <number>
  description <text>
~ dhcp snooping check <text>
  dhcp snooping enable
  dhcp snooping max-user-number <number>
  dhcp snooping trusted interface <interface>
  igmp-snooping enable
  igmp-snooping group-policy <2000-3999> [version <1-3>]
~ igmp-snooping lastmember-queryinterval <number>
~ igmp-snooping max-response-time <number>
~ igmp-snooping prompt-leave [<text>]
~ igmp-snooping proxy
~ igmp-snooping querier enable
~ igmp-snooping query-interval <number>
~ igmp-snooping report-suppress
~ igmp-snooping robust-count <number>
~ igmp-snooping router-aging-time <number>
~ igmp-snooping version <1-3>
  ip source check user-bind enable
  ip-subnet-vlan [<1-12>] ip <ip> <mask> [priority <0-7>]
~ mac-address <text>
  mac-address learning disable
  mac-limit (maximum <0-32768>|action {discard|forward}|alarm {enable|disable})…
  mac-vlan mac-address <mac> [<mac>] [priority <0-7>]
~ management-vlan
~ multicast drop-unknown
~ multicast layer-2 source-lifetime <number>
  mux-vlan
  name <text>
  policy-vlan mac-address <mac> ip <ip> [interface <interface>] [priority <0-7>]
  port <interface> [to <interface>]
  port <interface> [to <text>]
~ protocol-transparent
  protocol-vlan [<0-15>] {ipv4|ipv6|at|mode {ethernetv2-etype <name>|llc <text>|snap-etype <name>}}
~ statistic enable
  subordinate group <vlan-list>
  subordinate separate <vlan-list>
  traffic-filter inbound acl {[name] <acl>}
  traffic-filter outbound acl {[name] <acl>}
  traffic-policy <name> inbound
  traffic-policy <name> outbound
  undo access-vlan [<vlan-list>]
  undo igmp-snooping enable
  undo ip-subnet-vlan {all|<1-12>}
  undo mac-limit [<text>]
  undo subordinate group [<vlan-list>]
  undo subordinate separate [<vlan-list>]
  undo traffic-filter inbound [<text>]
  undo traffic-filter outbound [<text>]
  undo traffic-policy [<name>] inbound
  undo traffic-policy [<name>] outbound
~ unknown-unicast discard
```

## MSTP region (7)

```text
  active region-configuration
  check region-configuration
  instance <0-4094> vlan <vlan-list>
  region-name <name>
  revision-level <0-65535>
  undo instance <1-4094> [vlan <vlan-list>]
  vlan-mapping modulo <1-64>
```

## OSPF and OSPFv3 (85)

```text
  abr-summary <ip> <mask> (advertise|not-advertise|cost <0-16777214>)…
  abr-summary <ipv6/len> (not-advertise|advertise|cost <1-16777214>|tag <number>)…
  area <area>
  asbr-summary <ip> <mask> (not-advertise|tag <0-4294967295>|cost <0-16777214>)…
  asbr-summary <ipv6/len> (not-advertise|advertise|cost <1-16777214>|tag <number>)…
  authentication-mode keychain <name>
  authentication-mode {simple [plain|cipher] <name>|{md5|hmac-md5|hmac-sha256} [<1-255> [plain|cipher] <name>]|null}
  bandwidth-reference <1-2147483648>
  bfd all-interfaces <text>
  bfd all-interfaces enable
~ bfd all-interfaces frr-binding
  default {cost <0-16777214>|type <1-2>|tag <0-4294967295>}
  default-cost <0-16777214>
  default-route-advertise (always|cost <0-16777214>|type <1-2>|permit-calculate-other|match <name>|route-policy <name>)…
  default-route-advertise (always|cost <0-16777214>|type <1-2>|tag <0-4294967295>)…
  description <text>
~ dn-bit-check disable <name>
~ dn-bit-set disable <name>
  domain-id <text>
  enable log
  filter {<2000-2999>|ip-prefix <pfx>|route-policy <name>} export
  filter {<2000-2999>|ip-prefix <pfx>|route-policy <name>} import
  filter {<2000-3999>|ipv6-prefix <pfx>|route-policy <name>} {import|export}
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} export [{direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}|<interface>]
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} import [<interface>]
~ flooding-control <text>
  frr
~ graceful-restart
~ graceful-restart <text>
  import-route {direct|static|ripng [<1-65535>]|ospfv3 [<1-65535>]} (cost <0-16777214>|type <1-2>)…
  import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]} (cost <0-16777215>|type <1-2>|tag <0-4294967295>|route-policy <name>|med <0-4294967295>|cost-type <name>|{level-1|level-2|level-1-2})…
  log-peer-change
  loop-free-alternate
~ lsa-arrival-interval <text>
~ lsa-group-pacing <text>
~ lsa-originate-interval <text>
  lsdb-overflow-limit <number>
  maximum load-balancing <1-32>
  maximum-routes <text>
  mpls-te enable
  network <ip> <wildcard> [description <text>]
  nexthop <ip> weight <1-254>
  nssa (default-route-advertise|no-import-route|no-summary)…
  nssa (default-route-advertise|no-import-route|no-summary|flush-waiting-timer <1-40>|translator-always)…
~ opaque-capability enable
  peer <ip> [dr-priority <0-255>]
~ peer hold-max-cost timer <number>
  preference <1-255>
  preference ase <1-255>
  preference ase route-policy <name> [<1-255>]
  preference route-policy <name> [<1-255>]
~ prefix-priority <text>
~ range <text>
~ retransmission-limit <text>
  rfc1583 compatible
~ route-tag <text>
  router-id <ip>
  sham-link <ip> <ip> [cost <1-65535>] [<text>]
  silent-interface {all|<interface>}
~ snmp-agent trap enable feature-name ospf
~ spf-schedule-interval <text>
  stub [no-summary]
  stub-router [<text>]
~ suppress-default-route-advertisement
  suppress-reachability
~ traffic-adjustment
  undo abr-summary <ipv6/len>
  undo area <area>
  undo asbr-summary <ipv6/len>
  undo filter [<text>] export
  undo filter [<text>] import
  undo filter [<text>] {import|export}
  undo filter-policy [<text>]
  undo import-route <name> [<text>]
  undo import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}
  undo network <ip> <wildcard>
  undo nexthop <ip> weight
  undo nssa [<text>]
  undo preference [ase]
  undo router-id
  undo sham-link <ip> <ip>
  undo silent-interface {all|<interface>}
  undo stub [<text>]
  vlink-peer <ip> [<text>]
~ vpn-instance-capability simple
```

## IS-IS (57)

```text
~ adjacency-strict-check enable
  area-authentication-mode keychain <name>
  area-authentication-mode {simple|md5|hmac-sha256 key-id <0-65535>} [plain|cipher] <name> [ip|osi] [snp-packet {authentication-avoid|send-only}] [all-send-only]
  attached-bit advertise always
  attached-bit advertise never
  attached-bit avoid-learned-default
  auto-cost enable
  avoid-learned-default
  bandwidth-reference <1-2147483648>
  bfd all-interfaces enable
  circuit-cost <1-16777214>
  cost-style {narrow|wide|wide-compatible|narrow-compatible|compatible}
  default-route-advertise (always|cost <0-16777214>|type <1-2>|permit-calculate-other|match <name>|route-policy <name>)…
  default-route-advertise [always|match default|route-policy <name>] [cost <0-4261412864>] [tag <number>] [level-1|level-2|level-1-2] [avoid-learning]
  description <text>
  domain-authentication-mode keychain <name>
  domain-authentication-mode {simple|md5|hmac-sha256 key-id <0-65535>} [plain|cipher] <name> [ip|osi] [snp-packet {authentication-avoid|send-only}] [all-send-only]
~ dynamic-name <name>
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} export [{direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}|<interface>]
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} import [<interface>]
~ flash-flood [<text>]
  frr
~ graceful-restart [<text>]
  import-route isis level-1 into level-2 [filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>}] [tag <number>]
  import-route isis level-2 into level-1 [filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>}|tag <number>]
  import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]} (cost <0-16777215>|type <1-2>|tag <0-4294967295>|route-policy <name>|med <0-4294967295>|cost-type <name>|{level-1|level-2|level-1-2})…
  ipv6 default-route-advertise (always|cost <0-16777214>|route-policy <name>|{level-1|level-2|level-1-2})…
  ipv6 enable [topology {standard|ipv6|compatible}]
  ipv6 import-route {direct|static|unr|bgp [permit-ibgp]|ripng [<1-65535>]|ospfv3 [<1-65535>]} (cost <0-16777215>|tag <0-4294967295>|route-policy <name>|{level-1|level-2|level-1-2})…
~ ipv6 {preference|circuit-cost|maximum|summary|filter-policy|auto-cost|bandwidth-reference} <text>
  is-level {level-1|level-2|level-1-2}
  is-name <name>
  log-peer-change
~ lsp-fragments-extend [<text>]
~ lsp-length <text>
~ max-overload <text>
  maximum load-balancing <1-32>
  network-entity <name>
  nexthop <ip> weight <1-254>
~ nexthop <ip> weight <number>
~ optional-checksum enable
  preference <1-255>
~ prefix-priority <text>
~ purge-originator-identification enable
  set-overload
  set-overload <text>
  summary <ip> <mask> [<text>]
  suppress-reachability <text>
~ timer <text>
  traffic-eng [level-1|level-2|level-1-2]
  undo attached-bit advertise
~ undo dcn
  undo filter-policy [<text>]
  undo import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}
  undo ipv6 import-route <name> [<text>]
  undo nexthop <ip> weight
~ virtual-system <name>
```

## RIP and RIPng (29)

```text
  bfd all-interfaces enable
  checkzero
  default-cost <0-15>
  default-route originate [cost <0-15>] [<text>]
  description <text>
  filter-policy gateway <name> import
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} export [{direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}|<interface>]
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} import [<interface>]
~ graceful-restart
  host-route
  import-route {direct|static|ripng [<1-65535>]|ospfv3 [<1-65535>]} (cost <0-16777214>|type <1-2>)…
  import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]} (cost <0-16777215>|type <1-2>|tag <0-4294967295>|route-policy <name>|med <0-4294967295>|cost-type <name>|{level-1|level-2|level-1-2})…
  maximum load-balancing <1-32>
  network <ip>
~ peer <ip>
  preference <1-255>
  preference route-policy <name>
~ replay-protect [<number>]
  silent-interface {all|<interface>}
  summary
~ timers rip <text>
  undo filter-policy [<text>]
  undo import-route <name> [<text>]
  undo import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}
  undo network <ip>
  undo peer <ip>
  undo summary
  verify-source
  version <1-2>
```

## BGP and its address families (205)

```text
  active-route-advertise
  aggregate <ip> <mask> (as-set|detail-suppressed|suppress-policy <name>|attribute-policy <name>)…
  aggregate {<ipv6/len>|<ipv6> <0-128>} (as-set|detail-suppressed|suppress-policy <name>|attribute-policy <name>)…
* as-notation plain
~ as-path-limit [<number>]
~ attribute-set enable
~ bestroute add-path <text>
  bestroute as-path-ignore
  bestroute igp-metric-ignore
  bestroute med-confederation
  bestroute med-none-as-maximum
  bestroute med-plus-igp
* bgp-monitor <text>
~ check-first-as
  compare-different-as-med
  confederation id <as>
* confederation nonstandard
  confederation peer-as <as> [<as>] [<as>] [<as>] [<as>]
  dampening
  dampening [ibgp] [<text>]
  default ipv4-unicast
  default local-preference <0-4294967295>
  default med <0-4294967295>
  default-route imported
~ default-route imported <text>
~ deterministic-med
~ ebgp-interface-sensitive
~ ext-community-change enable
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} export [{direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}|<interface>]
  filter-policy {<2000-2999>|ip-prefix <pfx>|route-policy <name>} import [<interface>]
* graceful-restart
~ graceful-restart <text>
  group <name> [internal|external]
  import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]} (cost <0-16777215>|type <1-2>|tag <0-4294967295>|route-policy <name>|med <0-4294967295>|cost-type <name>|{level-1|level-2|level-1-2})…
  import-route {ripng [<1-65535>]|ospfv3 [<1-65535>]} (cost <0-16777215>|type <1-2>|tag <0-4294967295>|route-policy <name>|med <0-4294967295>|cost-type <name>|{level-1|level-2|level-1-2})…
~ ingress-lsp trigger [<text>]
* instance <text>
  ipv4-family [unicast]
  ipv4-family vpn-instance <name>
  ipv4-family vpnv4 [unicast]
  ipv6-family [unicast]
* l2vpn-ad-family
  l2vpn-family evpn
~ label-free
  load-balancing as-path-ignore
  load-balancing as-path-relax
  load-balancing eibgp <1-32>
* log-peer-change
  maximum load-balancing [ibgp|ebgp] <1-32>
  network <ip> [<mask>] [route-policy <name>]
  network {<ipv6/len>|<ipv6> <0-128>} [route-policy <name>]
~ nexthop recursive-lookup <text>
* peer {<ip>|<ipv6>|<name>} advertise additional-paths <text>
* peer {<ip>|<ipv6>|<name>} advertise best-external
  peer {<ip>|<ipv6>|<name>} advertise-community
* peer {<ip>|<ipv6>|<name>} advertise-ext-community
  peer {<ip>|<ipv6>|<name>} allow-as-loop [<1-10>]
  peer {<ip>|<ipv6>|<name>} as-number <as>
  peer {<ip>|<ipv6>|<name>} as-path-filter <name> export
  peer {<ip>|<ipv6>|<name>} as-path-filter <name> import
  peer {<ip>|<ipv6>|<name>} bfd <text>
  peer {<ip>|<ipv6>|<name>} bfd enable
  peer {<ip>|<ipv6>|<name>} capability-advertise <text>
  peer {<ip>|<ipv6>|<name>} connect-interface <interface> [<ip>]
  peer {<ip>|<ipv6>|<name>} connect-only
  peer {<ip>|<ipv6>|<name>} default-route-advertise [<text>]
  peer {<ip>|<ipv6>|<name>} description <text>
* peer {<ip>|<ipv6>|<name>} discard-ext-community
* peer {<ip>|<ipv6>|<name>} dscp <number>
  peer {<ip>|<ipv6>|<name>} ebgp-max-hop [<1-255>]
  peer {<ip>|<ipv6>|<name>} enable
  peer {<ip>|<ipv6>|<name>} fake-as <as>
  peer {<ip>|<ipv6>|<name>} filter-policy <2000-3999> export
  peer {<ip>|<ipv6>|<name>} filter-policy <2000-3999> import
* peer {<ip>|<ipv6>|<name>} graceful-restart [<text>]
  peer {<ip>|<ipv6>|<name>} group <name>
  peer {<ip>|<ipv6>|<name>} ignore
  peer {<ip>|<ipv6>|<name>} ip-prefix <name> export
  peer {<ip>|<ipv6>|<name>} ip-prefix <name> import
  peer {<ip>|<ipv6>|<name>} keep-all-routes
  peer {<ip>|<ipv6>|<name>} keychain <name>
  peer {<ip>|<ipv6>|<name>} label-route-capability [<text>]
  peer {<ip>|<ipv6>|<name>} listen-only
  peer {<ip>|<ipv6>|<name>} log-change
* peer {<ip>|<ipv6>|<name>} mpls-local-ifnet disable
  peer {<ip>|<ipv6>|<name>} next-hop-invariable
  peer {<ip>|<ipv6>|<name>} next-hop-local
* peer {<ip>|<ipv6>|<name>} out-delay <number>
  peer {<ip>|<ipv6>|<name>} password {cipher|simple} <name>
* peer {<ip>|<ipv6>|<name>} path-attribute-treat <text>
* peer {<ip>|<ipv6>|<name>} path-mtu auto-discovery
  peer {<ip>|<ipv6>|<name>} preferred-value <0-65535>
  peer {<ip>|<ipv6>|<name>} public-as-only
  peer {<ip>|<ipv6>|<name>} reflect-client
* peer {<ip>|<ipv6>|<name>} reply-to <text>
* peer {<ip>|<ipv6>|<name>} route-filter <text>
  peer {<ip>|<ipv6>|<name>} route-limit <text>
  peer {<ip>|<ipv6>|<name>} route-policy <name> export
  peer {<ip>|<ipv6>|<name>} route-policy <name> import
  peer {<ip>|<ipv6>|<name>} route-update-interval <number>
  peer {<ip>|<ipv6>|<name>} soo <name>
  peer {<ip>|<ipv6>|<name>} substitute-as
  peer {<ip>|<ipv6>|<name>} timer <text>
* peer {<ip>|<ipv6>|<name>} tracking [delay <number>]
  peer {<ip>|<ipv6>|<name>} upe
  peer {<ip>|<ipv6>|<name>} valid-ttl-hops <number>
  peer {<ip>|<name>} advertise {irb|irbv6|encap-type vxlan|arp|nd|mac-ip}
  policy vpn-target
  preference <1-255> <1-255> <1-255>
  preference route-policy <name>
~ reflect between-clients
~ reflect change-path-attribute
  reflector cluster-id <name>
~ route-relay-tunnel
~ route-select delay <number>
  router-id <ip>
  routing-table limit <text>
  shutdown
  summary automatic
~ supernet unicast advertise enable
  synchronization
* timer <text>
  undo aggregate <ip> <mask>
  undo aggregate {<ipv6/len>|<ipv6> <0-128>} (as-set|detail-suppressed|suppress-policy <name>|attribute-policy <name>)…
  undo bestroute as-path-ignore [<text>]
* undo check-first-as
  undo compare-different-as-med [<text>]
  undo dampening [<text>]
  undo default ipv4-unicast
  undo default local-preference [<text>]
  undo default med [<text>]
  undo default-route imported [<text>]
* undo ebgp-interface-sensitive
  undo filter-policy [<text>]
  undo group <name>
  undo import-route {direct|static|unr|rip [<1-65535>]|ospf [<1-65535>]|isis [<1-65535>]|bgp [permit-ibgp]}
  undo import-route {ripng|ospfv3} [<1-65535>]
  undo l2vpn-family evpn
  undo maximum load-balancing [<text>]
  undo network <ip> [<mask>]
  undo network {<ipv6/len>|<ipv6> <0-128>} [route-policy <name>]
  undo peer {<ip>|<ipv6>|<name>}
  undo peer {<ip>|<ipv6>|<name>} advertise [<text>]
  undo peer {<ip>|<ipv6>|<name>} advertise-community [<text>]
  undo peer {<ip>|<ipv6>|<name>} advertise-ext-community [<text>]
  undo peer {<ip>|<ipv6>|<name>} allow-as-loop [<text>]
  undo peer {<ip>|<ipv6>|<name>} as-number [<text>]
  undo peer {<ip>|<ipv6>|<name>} as-path-filter [<name>] export
  undo peer {<ip>|<ipv6>|<name>} as-path-filter [<name>] import
  undo peer {<ip>|<ipv6>|<name>} bfd [<text>]
  undo peer {<ip>|<ipv6>|<name>} capability-advertise [<text>]
  undo peer {<ip>|<ipv6>|<name>} connect-interface [<text>]
  undo peer {<ip>|<ipv6>|<name>} connect-only [<text>]
  undo peer {<ip>|<ipv6>|<name>} default-route-advertise [<text>]
  undo peer {<ip>|<ipv6>|<name>} description [<text>]
  undo peer {<ip>|<ipv6>|<name>} discard-ext-community [<text>]
  undo peer {<ip>|<ipv6>|<name>} dscp [<text>]
  undo peer {<ip>|<ipv6>|<name>} ebgp-max-hop [<text>]
  undo peer {<ip>|<ipv6>|<name>} enable
  undo peer {<ip>|<ipv6>|<name>} fake-as [<text>]
  undo peer {<ip>|<ipv6>|<name>} filter-policy [<name>] export
  undo peer {<ip>|<ipv6>|<name>} filter-policy [<name>] import
  undo peer {<ip>|<ipv6>|<name>} graceful-restart [<text>]
  undo peer {<ip>|<ipv6>|<name>} group [<text>]
  undo peer {<ip>|<ipv6>|<name>} ignore [<text>]
  undo peer {<ip>|<ipv6>|<name>} ip-prefix [<name>] export
  undo peer {<ip>|<ipv6>|<name>} ip-prefix [<name>] import
  undo peer {<ip>|<ipv6>|<name>} keep-all-routes [<text>]
  undo peer {<ip>|<ipv6>|<name>} keychain [<text>]
  undo peer {<ip>|<ipv6>|<name>} label-route-capability [<text>]
  undo peer {<ip>|<ipv6>|<name>} listen-only [<text>]
  undo peer {<ip>|<ipv6>|<name>} log-change [<text>]
  undo peer {<ip>|<ipv6>|<name>} mpls-local-ifnet [<text>]
  undo peer {<ip>|<ipv6>|<name>} next-hop-invariable [<text>]
  undo peer {<ip>|<ipv6>|<name>} next-hop-local [<text>]
  undo peer {<ip>|<ipv6>|<name>} out-delay [<text>]
  undo peer {<ip>|<ipv6>|<name>} password [<text>]
  undo peer {<ip>|<ipv6>|<name>} path-attribute-treat [<text>]
  undo peer {<ip>|<ipv6>|<name>} path-mtu [<text>]
  undo peer {<ip>|<ipv6>|<name>} preferred-value [<text>]
  undo peer {<ip>|<ipv6>|<name>} public-as-only [<text>]
  undo peer {<ip>|<ipv6>|<name>} reflect-client [<text>]
  undo peer {<ip>|<ipv6>|<name>} reply-to [<text>]
  undo peer {<ip>|<ipv6>|<name>} route-filter [<text>]
  undo peer {<ip>|<ipv6>|<name>} route-limit [<text>]
  undo peer {<ip>|<ipv6>|<name>} route-policy [<name>] export
  undo peer {<ip>|<ipv6>|<name>} route-policy [<name>] import
  undo peer {<ip>|<ipv6>|<name>} route-update-interval [<text>]
  undo peer {<ip>|<ipv6>|<name>} soo [<text>]
  undo peer {<ip>|<ipv6>|<name>} substitute-as [<text>]
  undo peer {<ip>|<ipv6>|<name>} timer [<text>]
  undo peer {<ip>|<ipv6>|<name>} tracking [<text>]
  undo peer {<ip>|<ipv6>|<name>} upe [<text>]
  undo peer {<ip>|<ipv6>|<name>} valid-ttl-hops [<text>]
  undo peer {<ip>|<name>} advertise {irb|irbv6|encap-type vxlan|arp|nd|mac-ip}
  undo policy vpn-target
  undo preference [<text>]
  undo reflect between-clients
  undo reflector cluster-id [<text>]
  undo summary automatic [<text>]
  undo synchronization
* undo {check-first-as|ebgp-interface-sensitive|reflect between-clients}
  undo {ipv4-family {vpnv4|vpn-instance <name>}|ipv6-family [unicast]}
* vpls-family
  {ipv4-family {multicast|vpn-target|mdt|mvpn}|ipv6-family {multicast|vpnv6|vpn-instance <name>}} [<text>]
```

## VPN instances and tunnel policies (22)

```text
* apply-label per-instance
  description <text>
  export route-policy <name>
  import route-policy <name>
  ipv4-family
* ipv6-family
* log-resource-event
* prefix limit <text>
  route-distinguisher <community>
  route-distinguisher <name>
* routing-table limit <text>
  tnl-policy <name>
  tunnel binding destination <ip> te <interface> [down-switch]
  tunnel select-seq (gre|lsp|cr-lsp|ldp|bgp)… load-balance-number <1-64>
  undo export route-policy
  undo import route-policy
  undo ipv4-family
  undo tnl-policy
  undo vpn-target {all|<community> [<community>] [<community>] [<community>] [both|export-extcommunity|import-extcommunity]}
  vpn-target <community> [<community>] [<community>] [<community>] [both|export-extcommunity|import-extcommunity]
* vpn-target <community> [export-extcommunity|import-extcommunity|both] evpn
* vxlan vni <1-16777215>
```

## MPLS and LDP (31)

```text
~ accept target-hello all
~ authentication <text>
~ auto-frr lsp-trigger all
~ backoff timer <text>
~ graceful-restart
~ graceful-restart timer <text>
~ inbound peer <text>
  label advertise {implicit-null|explicit-null|non-null}
~ label distribution control-mode {independent|ordered}
~ label-withdraw-delay
~ longest-match
~ loop-detect
  lsp-trigger {all|host|none|ip-prefix <pfx>}
  md5-password {plain|cipher} <ip> <name>
~ mpls bfd <text>
~ mpls bfd enable
~ mpls bfd-trigger <text>
~ mpls ldp <text>
~ mpls ldp sync
~ mpls mtu <text>
  mpls rsvp-te
~ mpls rsvp-te <text>
  mpls te
~ mpls te <text>
  mpls te cspf
~ outbound peer <text>
~ propagate mapping {for ip-prefix <name>|<text>}
~ proxy-egress disable
  remote-ip <ip>
~ ttl propagate {public|vpn}
  undo lsp-trigger
```

## Multicast (40)

```text
~ anycast-rp <ip>
~ auto-rp listening enable
~ bfd <text>
  bsr-policy <2000-2999>
  c-bsr <interface> [<0-32> [<0-255>]]
~ c-bsr {priority <0-255>|hash-length <0-32>|admin-scope|holdtime <number>|interval <number>}
  c-rp <interface> (group-policy <2000-2999>|priority <0-255>|holdtime <number>|advertisement-interval <number>)…
~ cache-sa-enable
  crp-policy <3000-3999>
~ embedded-rp <number>
~ encap-data-enable
~ global limit <number>
~ hello-option <text>
~ holdtime <text>
~ import-source [<text>]
~ lastmember-queryinterval <number>
~ max-response-time <number>
  neighbor-policy <2000-2999>
~ originating-rp <interface>
  peer <ip> connect-interface <interface>
~ peer <ip> {mesh-group|description|keep-alive|minimum-ttl|request-sa-enable|sa-cache-maximum|sa-policy|sa-request-policy|password} [<text>]
~ probe-interval <number>
  register-policy <3000-3999>
~ register-source <interface>
~ register-suppression-timeout <number>
~ require-router-alert
~ robust-count <number>
~ send-router-alert
  shutdown <ip>
  source-policy <2000-3999>
  spt-switch-threshold {infinity|<1-4194304>} [group-policy <text>]
  ssm-policy <2000-2999>
~ state-refresh-interval <number>
~ state-refresh-ttl <number>
  static-rp <ip> [<2000-2999>] [preferred]
~ static-rpf-peer <text>
~ timer <text>
~ timer retry <number>
  undo peer <ip>
  undo shutdown <ip>
```

## VXLAN: bridge domains and EVPN (16)

```text
~ arp broadcast-suppress enable
~ arp broadcast-suppress mode <text>
~ broadcast-suppression <text>
  description <text>
~ dhcp snooping enable
  evpn
~ igmp snooping enable
  l2 binding vlan <1-4094>
~ mac-address limit <text>
  route-distinguisher {auto|<name>}
~ statistic enable
~ statistics enable
  undo evpn
  undo vpn-target {all|<community> [<community>] [<community>] [both|export-extcommunity|import-extcommunity]}
  vpn-target <community> [<community>] [<community>] [both|export-extcommunity|import-extcommunity]
  vxlan vni <1-16777215>
```

## Policy-based routing (8)

```text
* apply access-vpn vpn-instance <text>
  apply default output-interface <interface>
  apply ip-address default next-hop <ip> [<ip>]
  apply ip-address next-hop <ip> [<ip>] [track <text>]
  apply ip-precedence <0-7>
  apply output-interface <interface> [<interface>]
  if-match acl <acl>
~ if-match packet-length <number> <number>
```

## QoS queues and maps (6)

```text
  input <0-63> [to <0-63>] output <0-63>
  queue {<0-7> [to <0-7>]} {gts cir <number> [cbs <number>]|drop-profile <name>|weight <number>|length <text>}
  schedule <text>
  wred {dscp|ip-precedence}
  {8021p-inbound|8021p-outbound|ip-dscp-inbound|ip-dscp-outbound|mpls-exp-inbound|mpls-exp-outbound} <text>
~ {dscp|ip-precedence|color} <text>
```

## RADIUS and HWTACACS templates (38)

```text
~ hwtacacs-server algorithm <text>
~ hwtacacs-server attribute <text>
~ hwtacacs-server called-station-id <text>
~ hwtacacs-server calling-station-id <text>
~ hwtacacs-server detect-server <text>
~ hwtacacs-server nas-port-format <text>
~ hwtacacs-server nas-port-id-format <text>
~ hwtacacs-server retransmit <text>
  hwtacacs-server shared-key {cipher|simple} <name>
  hwtacacs-server source-ip <ip>
~ hwtacacs-server timeout <text>
~ hwtacacs-server timer <text>
~ hwtacacs-server traffic-unit {byte|gbyte|kbyte|mbyte}
  hwtacacs-server user-name domain-included
  hwtacacs-server user-name original
  hwtacacs-server {authentication|authorization|accounting} <ip> [<1-65535>] (source {ip-address <ip>|LoopBack <0-1023>|<interface>}|vpn-instance <vpn>|weight <0-100>)… [secondary|third]
~ radius-server algorithm <text>
~ radius-server attribute <text>
~ radius-server called-station-id <text>
~ radius-server calling-station-id <text>
~ radius-server detect-server <text>
~ radius-server nas-port-format <text>
~ radius-server nas-port-id-format <text>
~ radius-server retransmit <text>
  radius-server shared-key {cipher|simple} <name>
  radius-server source-ip <ip>
~ radius-server timeout <text>
~ radius-server timer <text>
~ radius-server traffic-unit {byte|gbyte|kbyte|mbyte}
  radius-server user-name domain-included
  radius-server user-name original
  radius-server {authentication|authorization|accounting} <ip> [<1-65535>] (source {ip-address <ip>|LoopBack <0-1023>|<interface>}|vpn-instance <vpn>|weight <0-100>)… [secondary|third]
  undo hwtacacs-server shared-key
  undo hwtacacs-server user-name domain-included
  undo hwtacacs-server {authentication|authorization|accounting} [<ip>] [<text>]
  undo radius-server shared-key
  undo radius-server user-name domain-included
  undo radius-server {authentication|authorization|accounting} [<ip>] [<text>]
```

## Zones on AR routers (13)

```text
~ description <text>
~ detect <text>
  firewall enable
~ nat outbound <text>
~ nat server <text>
  packet-filter <2000-3999> inbound
  packet-filter <2000-3999> outbound
  packet-filter default {permit|deny} inbound
  packet-filter default {permit|deny} outbound
  priority <0-15>
~ session-log <text>
  undo packet-filter [<2000-3999>] inbound
  undo packet-filter [<2000-3999>] outbound
```

## Route policies (47)

```text
  apply as-path none overwrite
  apply as-path {<as> [<as>] [<as>] [<as>] [<as>]} {additive|overwrite}
~ apply backup-interface <interface>
~ apply backup-nexthop <name>
  apply comm-filter <name> delete
  apply community {none|(<community>|internet|no-advertise|no-export|no-export-subconfed)…} [additive]
  apply cost [+|-] <0-4294967295>
  apply cost {igp-cost|inherit|none}
  apply cost-type {type-1|type-2|internal|external}
~ apply dampening <text>
  apply extcommunity rt <community> [rt <community>] [additive]
  apply ip-address next-hop <ip>
  apply ip-address next-hop {peer-address|blackhole}
~ apply ip-precedence <number>
  apply ipv6 next-hop <ipv6>
  apply isis {level-1|level-2|level-1-2}
~ apply large-community <text>
  apply local-preference <0-4294967295>
~ apply mpls-label
  apply origin {igp|egp <as>|incomplete}
~ apply ospf {backbone|stub-area}
  apply preference <1-255>
  apply preferred-value <0-65535>
~ apply qos-local-id <number>
  apply tag <0-4294967295>
~ apply traffic-index <number>
~ apply tunnel-policy <name>
  continue [<0-65535>]
  description <text>
  goto next-node [<0-65535>]
  if-match acl <name>
  if-match as-path-filter <name>
  if-match community-filter <name> [whole-match]
  if-match cost <0-4294967295>
  if-match extcommunity-filter <name>
  if-match interface <interface>
~ if-match ip group-address {acl <number>|ip-prefix <name>}
  if-match ip next-hop {acl <2000-2999>|ip-prefix <name>}
  if-match ip route-source {acl <2000-2999>|ip-prefix <name>}
  if-match ip-prefix <name>
  if-match ipv6 {address|next-hop|route-source} prefix-list <name>
~ if-match large-community-filter <name>
~ if-match mpls-label
  if-match rd-filter <1-255>
  if-match route-type {external-type1|external-type2|external-type1or2|internal|nssa-external-type1|nssa-external-type2}
  if-match tag <0-4294967295>
  undo {if-match|apply} {ipv6|extcommunity-filter|extcommunity} [<text>]
```

## ACLs for IPv4 and IPv6 (9)

```text
  description <text>
  rule <0-4294967294> description <text>
  rule [<0-4294967294>] {permit|deny} (source {any|<ip> <wildcard>}|time-range <name>|logging|fragment|vpn-instance <vpn>)…
  rule [<0-4294967294>] {permit|deny} (source {any|<ipv6/len>|<ipv6> <0-128>}|time-range <name>|logging|fragment)…
  rule [<0-4294967294>] {permit|deny} (source-mac <mac> [<mac>]|destination-mac <mac> [<mac>]|vlan-id <1-4094>|l2-protocol <name>|8021p <0-7>|time-range <name>)…
  rule [<0-4294967294>] {permit|deny} {ipv6|tcp|udp|icmpv6|gre|ospf} (source {any|<ipv6/len>|<ipv6> <0-128>}|destination {any|<ipv6/len>|<ipv6> <0-128>}|source-port {eq <name>|gt <name>|lt <name>|neq <name>|range <name> <name>}|destination-port {eq <name>|gt <name>|lt <name>|neq <name>|range <name> <name>}|icmp6-type {echo|echo-reply|<0-255>}|time-range <name>|tcp-flag established|dscp <name>|logging|fragment)…
  rule [<0-4294967294>] {permit|deny} {ip|tcp|udp|icmp|igmp|gre|ospf|ipinip|esp|ah|<1-255>} (source {any|<ip> <wildcard>}|destination {any|<ip> <wildcard>}|source-port {eq <name>|gt <name>|lt <name>|neq <name>|range <name> <name>}|destination-port {eq <name>|gt <name>|lt <name>|neq <name>|range <name> <name>}|icmp-type {echo|echo-reply|ttl-exceeded|host-unreachable|port-unreachable|net-unreachable|<0-255> [<0-255>]}|time-range <name>|tcp-flag {established|ack|fin|psh|rst|syn|urg}|dscp <dscp>|precedence <prec>|tos <tos>|logging|fragment|vpn-instance <vpn>)…
  step <1-20>
  undo rule <0-4294967294> [<text>]
```

## Traffic policies (MQC) (49)

```text
~ accounting
  car <8-4294967295> [cbs <1-4294967295>] [pbs <1-4294967295>] [<text>]
  car cir <8-4294967295> [pir <8-4294967295>] [cbs <1-4294967295>] [pbs <1-4294967295>] [<text>]
  classifier <name> behavior <name>
  deny
~ drop-profile <name>
  gts cir <8-4294967295> [cbs <number>] [<text>]
  if-match 8021p <0-7>
  if-match acl <acl>
  if-match any
~ if-match cvlan-8021p <0-7>
~ if-match cvlan-id <1-4094>
  if-match destination-mac <mac> [<mac>]
~ if-match double-tag
  if-match dscp <text>
~ if-match flow-id <name>
~ if-match fr-de
  if-match inbound-interface <interface>
  if-match ip-precedence <0-7>
  if-match ipv6 acl <name>
  if-match l2-protocol <name>
  if-match protocol {ip|ipv6|tcp|udp|icmp}
  if-match qos-group <1-99>
  if-match rtp start-port <2000-65535> end-port <2000-65535>
  if-match source-mac <mac> [<mac>]
  if-match tcp [<text>]
  if-match vlan-id <1-4094>
~ ip-prefix <text>
  mirroring to observe-port [<1-8>]
~ nest top-most vlan-id <1-4094>
  permit
  queue wfq [queue-number <number>]
  queue {af|ef|llq} bandwidth {pct <1-100>|<8-4294967295>} [cbs <number>]
  redirect interface <interface>
  redirect ip-nexthop <ip>
  remark 8021p <0-7>
~ remark cvlan-id <1-4094>
~ remark destination-mac <mac>
  remark dscp <name>
~ remark fr-de <0-1>
  remark ip-precedence <0-7>
  remark local-precedence <name>
  remark qos-group <1-99>
~ remark vlan-id <1-4094>
  statistic enable
~ traffic-policy <name>
  undo if-match dscp [<text>]
  undo queue {af|ef|llq|wfq}
  undo remark {dscp|8021p|local-precedence}
```

## DHCP pools (38)

```text
  address prefix <ipv6/len> [life-time <text>]
~ alarm ip-used percentage <text>
  bootfile <name>
~ capwap-ac <text>
~ conflict auto-recycle <text>
~ conflict-address expire-time <text>
  dhcp-server <ip> [<0-19>]
  dns-domain-name <name>
  dns-list <ip> [<ip>] [<ip>] [<ip>]
  dns-server <ipv6>
  dns-suffix <text>
  domain-name <name>
  excluded-address <ipv6> [to <ipv6>]
  excluded-ip-address <ip> [<ip>]
~ force insert option <text>
  gateway-list <ip> [<ip>] [<ip>] [<ip>]
  import all
~ information-refresh <number>
  lease {day <0-999> [hour <0-23> [minute <0-59>]]|unlimited}
  lock
  logging
  nbns-list <ip> [<ip>] [<ip>] [<ip>]
  netbios-type <name>
  network <ip> [mask <mask>]
  next-server <ip>
~ nis-server <text>
  option <1-254> [sub-option <1-254>] {ip-address <ip>|ascii <text>|hex <name>} [<ip>]
~ option125 <text>
~ option60 <text>
~ prefix-delegation <text>
~ renew-time-percent <text>
  reserved ip-address <ip> [<ip>]
  section <0-255> <ip> [<ip>]
~ sip-server <text>
  sname <name>
~ static-bind <text>
  static-bind ip-address <ip> mac-address <mac> [<text>]
  vpn-instance <name>
```

## Users and login lines (59)

```text
~ aaa-author session-timeout <text>
~ accounting realtime <number>
~ accounting start-fail <text>
  accounting-scheme <name>
  acl <2000-3999> inbound
  acl <2000-3999> outbound
  authentication-mode {aaa|password|none}
  authentication-scheme <name>
~ authentication-super {super|radius|hwtacacs|none}
~ authorization-cmd <text>
  authorization-scheme <name>
  auto-execute command <text>
~ bind manager-user <name> role <name>
~ cmd recording-scheme <name>
~ databits {5|6|7|8}
  domain <name> [admin]
~ domain-name-delimiter <name>
~ escape-key <text>
~ flow-control {hardware|software|none}
  history-command max-size <0-256>
  idle-timeout <0-35791> [<0-59>]
~ local-aaa-user <text>
  local-user <name> device-type <text>
  local-user <name> expire-date <name>
  local-user <name> ftp-directory <name>
  local-user <name> password {irreversible-cipher|cipher|simple} <name> [privilege level <0-15>]
  local-user <name> privilege level <0-15>
  local-user <name> service-type (terminal|telnet|ssh|ftp|http|ppp|web|8021x|bind|x25-pad|api)…
  local-user <name> state {active|block}
  local-user <name> time-range <name>
  local-user <name> {idle-timeout|access-limit|user-group} <text>
~ local-user policy <text>
~ manager-user <name>
~ modem {both|call-in}
~ outbound recording-scheme <name>
~ parity {none|odd|even|mark|space}
  protocol inbound {all|ssh|telnet}
~ recording-scheme <name>
~ role <name>
  screen-length <0-512> [temporary]
~ service-scheme <name>
  set authentication password cipher
  set authentication password {cipher|simple} <name>
~ set authentication-mode <text>
  shell
  speed <number>
~ stopbits {1|1.5|2}
~ system recording-scheme <name>
  undo acl [<2000-3999>] inbound
  undo acl [<2000-3999>] outbound
  undo authentication-mode
  undo local-user <name> [<text>]
~ undo local-user policy <text>
~ undo server no-response accounting
  undo set authentication password
  user privilege level <0-15>
~ user-group <name>
  {authentication-mode|authorization-mode|accounting-mode} <text>
  {authentication-scheme|authorization-scheme|accounting-scheme|radius-server|hwtacacs-server|service-type|ip-pool} <text>
```

## IPsec and IKE (60)

```text
~ aaa authorization <text>
  ah authentication-algorithm <name>
~ ah sha2-256-compatible enable
~ alias <name>
~ anti-replay <text>
  authentication-algorithm <name>
  authentication-method {pre-share|rsa-signature}
* certificate local-filename <name>
~ config-exchange <text>
  dh <name>
~ dpd <text>
  encapsulation-mode {tunnel|transport|auto}
  encryption-algorithm <name> [<128-256>]
  esp authentication-algorithm {md5|sha1|sha2-256|sha2-384|sha2-512|sm3}
  esp encryption-algorithm aes <128-256>
  esp encryption-algorithm {des|3des|aes-128|aes-192|aes-256|aes-cbc-128|aes-cbc-192|aes-cbc-256|sm1|sm4}
  exchange-mode {main|aggressive}
  ike-peer <name>
  ike-proposal <1-99>
~ ikev1 <text>
  integrity-algorithm <name>
~ lifetime-notification-message enable
  local-address <ip>
~ local-id <text>
~ local-id-reflect enable
  local-id-type <name>
~ nat traversal
~ peer <text>
  pfs <name>
  pki realm <name>
~ policy enable
  pre-shared-key <name>
  pre-shared-key {cipher|simple} <name>
  prf <name>
  proposal <name>
~ qos group <number>
~ qos pre-classify
~ re-authentication interval <number>
  remote-address <ip>
  remote-id <name>
  remote-name <name>
~ respond-only enable
~ route inject {static|dynamic}
~ rsa <text>
~ sa binding vpn-instance <name>
  sa duration <60-604800>
  sa duration <text>
  sa spi inbound {esp|ah} <256-4294967295>
  sa spi outbound {esp|ah} <256-4294967295>
  sa string-key inbound {esp|ah} [cipher|simple] <name>
  sa string-key outbound {esp|ah} [cipher|simple] <name>
  sa trigger-mode {auto|traffic-based}
~ scenario <text>
  security acl <3000-3999>
~ speed-limit <text>
  transform {esp|ah|ah-esp}
  tunnel local <ip>
  tunnel remote <ip>
  undo version <1-2>
  version <1-2>
```

## BFD and NQA (21)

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

## USG firewall (109)

```text
~ action <text>
  action destination-nat [static {address-to-address|port-to-address|port-to-port|address-to-port}] address <ip> [<1-65535>]
* action destination-nat address-group <name>
* action source-nat static-mapping <name>
  action {permit|deny|source-nat|no-nat}
  action {permit|deny}
  action {source-nat {easy-ip|address-group <name> [no-pat]}|no-nat|nat {easy-ip|address-group <name>}}
~ add <text>
  add interface <interface>
  address [<0-4096>] <ip> {mask <mask>|<wildcard>}
  address [<0-4096>] {range <ip> <ip>|address-set <name>}
  address-group <0-255> [no-pat]
* application category <text>
  application {app <name>|any}
~ assign <text>
  authentication-simple cipher <name>
  counting enable
~ default action <text>
  default action {permit|deny}
  description <text>
  destination <ip> (interface <interface>|mode {icmp|arp}|next-hop {<ip>|dhcp})…
~ destination <text>
~ destination-address <text>
  destination-address {any|<ip> {<length>|mask <mask>|<wildcard>}|<ip/len>|range <ip> <ip>|address-set <name>}
  destination-address-exclude {<ip> {<length>|mask <mask>|<wildcard>}|<ip/len>|range <ip> <ip>|address-set <name>}
~ destination-zone <text>
  destination-zone {any|<name> [<name>] [<name>]}
~ detect <name>
  disable
  e-trunk <text>
  easy-ip <interface>
  egress-interface <interface>
  enable
  exclude-ip <text>
~ exclude-port <text>
~ ike-peer <name>
~ ingress-interface <interface>
  least active-linknumber <number>
* location <text>
  long-link aging-time <0-24000>
  long-link enable
~ mode <text>
  mode {pat|no-pat global|no-pat local|full-cone global}
  nat-type {nat44|nat64|nat66|all}
* parent-group <name>
~ password <text>
  peer-address <ip> source-address <ip>
~ peer-link <text>
~ pfs <name>
  policy <0-16000>
  policy destination {any|<ip> {<wildcard>|mask <mask>}|address-set <name>|range <ip> <ip>}
  policy logging
  policy service service-set <name>
  policy source {any|<ip> {<wildcard>|mask <mask>}|address-set <name>|range <ip> <ip>}
  priority <number>
  profile url-filter <name>
* profile {av|ips|data-filter|file-block|app-control|mail-filter|apt-defence|dns-filter} <name>
~ proposal <name>
  route enable
  rule copy <name> <name>
  rule move <name> {before|after} <name>
  rule move <name> {top|bottom|up|down}
  rule name <name>
  rule rename <name> <name>
~ sa duration <text>
  section [<0-255>] <ip> [<ip>]
~ security acl <number>
~ service <text>
  service [<0-1024>] protocol {tcp|udp} [source-port <0-65535> [to <0-65535>]] [destination-port <0-65535> [to <0-65535>]]
  service [<0-1024>] {protocol {icmp|<1-255>}|service-set <name>}
  service {any|protocol {icmp|<1-255>}|protocol {tcp|udp} [source-port <name> [to <name>]] destination-port <1-65535> [to <1-65535>]|<name> [<name>] [<name>]}
  session aging-time <1-65535>
  session logging
  set priority <1-100>
~ signature-set <text>
~ smart-nopat <ip>
  source ip <ip>
~ source-address <text>
  source-address {any|<ip> {<length>|mask <mask>|<wildcard>}|<ip/len>|range <ip> <ip>|address-set <name>}
  source-address-exclude {<ip> {<length>|mask <mask>|<wildcard>}|<ip/len>|range <ip> <ip>|address-set <name>}
  source-ip <ip>
~ source-zone <text>
  source-zone {any|<name> [<name>] [<name>]}
~ srcip-car-num <number>
  status active
* terminal-group <name>
  time-range <name>
  timer <text>
~ times <number>
  traffic logging enable
~ tx-interval <number>
  undo add interface <interface>
  undo destination [<ip>] [<text>]
  undo destination-address [<text>]
  undo destination-address-exclude [<text>]
  undo destination-zone [<name>]
  undo policy destination [<text>]
  undo policy source [<text>]
  undo rule all
  undo rule name <name>
  undo service <0-1024>
  undo service [<text>]
  undo source-address [<text>]
  undo source-address-exclude [<text>]
  undo source-zone [<name>]
* url category <text>
* user user-group <name>
  user {any|username <name>}
  vlan-id <1-4094>
```

## Wi-Fi controller (217)

```text
~ ac protect <text>
~ advertise-ap-name enable
  air-scan-profile name <name>
~ airtime-fair-schedule enable
~ alarm-restriction <text>
~ antenna-gain <number>
~ anti-attack <text>
  ap auth-mode {mac-auth|sn-auth|no-auth}
  ap blacklist mac <mac>
~ ap led off <text>
~ ap ledinfo <text>
~ ap lldp enable
~ ap username <name> password cipher <name>
  ap whitelist {mac <mac>|sn <name>}
  ap-confirm {all|mac <mac>|sn <name>}
  ap-group <name>
  ap-group name <name>
  ap-id <0-8191> [type-id <number>] [ap-mac <mac>] [ap-sn <name>]
  ap-mac <mac> [ap-id <0-8191>]
  ap-name <name>
  ap-regroup {ap-id <0-8191>|ap-name <name>|ap-group <name>} new-group <name>
  ap-rename {ap-id <0-8191>|ap-name <name>} new-name <name>
  ap-reset {all|ap-id <0-8191>|ap-name <name>|ap-group <name>}
~ ap-system-profile <name>
  ap-system-profile name <name>
~ ap-update <text>
~ arp anti-attack check user-bind enable
  assignment {hash|even}
~ association-timeout <number>
  authentication-profile <name>
~ band-steer <text>
~ band-steer disable
~ beacon-2g-rate <name>
~ beacon-5g-rate <number>
~ beacon-interval <number>
  ble-profile name <name>
~ calibrate <text>
~ calibrate enable {auto|manual|schedule} [<text>]
  channel {20mhz|40mhz-plus|40mhz-minus|80mhz} <1-196>
~ channel-load-mode {indoor|outdoor}
~ commit <name>
  country-code <name>
~ coverage distance <number>
~ dca-channel <text>
~ defence-profile <name>
~ deny-broadcast-probe enable
~ description <text>
~ dhcp trust port
~ dot11a <text>
~ dot11bg <text>
~ dot11r enable
~ dtim-interval <number>
~ dynamic-blacklist enable
  eirp <1-127>
~ forward-mode <text>
  forward-mode {direct-forward|tunnel|softgre <name>}
~ frequency {2.4g|5g}
~ high-density enable
~ home-agent {ac|ap}
~ hotspot2-profile <name>
  hotspot2-profile name <name>
~ ids <text>
~ interference <text>
~ ip source check user-bind enable
~ keep-service enable
~ layer3-roam {enable|disable}
~ learn-client-address <text>
~ led off
~ legacy-station {enable|disable|only-dot11b disable}
~ lldp <text>
~ location-profile <name>
  location-profile name <name>
~ management-vlan <number>
  max-sta-number <number>
~ mcs <text>
  mesh-handover-profile name <name>
~ mesh-id <name>
~ mesh-profile <name>
~ mesh-profile <name> <text>
  mesh-profile name <name>
  mesh-whitelist-profile name <name>
~ mode <text>
~ mu-mimo <text>
~ mu-mimo disable
~ ofdma downlink enable
~ optimize <text>
~ permit-ap <text>
~ permit-vlan <text>
~ pmf {optional|mandatory}
  port-link-profile name <name>
~ port-type <text>
~ power auto-adjust enable
~ priority <text>
~ protect-ap-profile <name>
~ protect-link <text>
~ provision-ap
~ qbss-load enable
  radio <0-2>
  radio disable
~ radio-2g-profile <name>
  radio-2g-profile name <name>
~ radio-5g-profile <name>
  radio-5g-profile name <name>
~ rate-limit <text>
~ reach-max-sta hide-ssid disable
  regulatory-domain-profile [name] <name>
  regulatory-domain-profile name <name>
~ report-sta-assoc enable
~ roam <text>
~ rrm-policy <text>
  rrm-profile name <name>
~ rts-cts-mode <text>
~ rts-cts-threshold <number>
~ sac-profile <name>
  sac-profile name <name>
~ scan-channel-set <text>
  security wpa3 sae pass-phrase <name> aes
  security {open|{wpa2|wpa|wpa-wpa2|wpa3} {psk {pass-phrase|hex} <name> {aes|tkip|aes-tkip}|dot1x {aes|tkip|aes-tkip}}|wep [share-key]}
~ security-profile <name>
  security-profile [name] <name>
  security-profile name <name>
~ service-mode disable
  service-vlan {vlan-id <1-4094>|vlan-pool <name>}
~ sfn-roam enable
~ short-preamble disable
~ single-txchain enable
~ smart-roam <text>
~ spectrum-analysis enable
~ spoof-ssid <text>
~ ssid <name>
  ssid <text>
  ssid-hide enable
  ssid-profile [name] <name>
  ssid-profile name <name>
  sta-blacklist-profile <name>
  sta-blacklist-profile name <name>
~ sta-load-balance <text>
  sta-mac <mac> [description <text>]
  sta-whitelist-profile <name>
  sta-whitelist-profile name <name>
~ station-blacklist <text>
~ temporary-management <name>
~ temporary-management switch <name>
~ traffic-optimize <text>
  traffic-profile <name>
  traffic-profile name <name>
~ type <name>
~ u-apsd enable
~ uac <text>
  undo air-scan-profile name <name>
  undo ap ap-id <0-8191>
  undo ap-group name <name>
  undo ap-system-profile name <name>
  undo ble-profile name <name>
~ undo calibrate <text>
~ undo dhcp trust port
  undo hotspot2-profile name <name>
  undo location-profile name <name>
  undo mesh-handover-profile name <name>
  undo mesh-profile name <name>
  undo mesh-whitelist-profile name <name>
  undo port-link-profile name <name>
  undo radio disable
  undo radio-2g-profile name <name>
  undo radio-5g-profile name <name>
  undo regulatory-domain-profile name <name>
  undo rrm-profile name <name>
  undo sac-profile name <name>
  undo security
  undo security-profile name <name>
~ undo service-ap <text>
  undo ssid-profile name <name>
  undo sta-blacklist-profile
  undo sta-blacklist-profile name <name>
  undo sta-whitelist-profile
  undo sta-whitelist-profile name <name>
  undo traffic-profile name <name>
~ undo user-isolate
  undo user-profile name <name>
  undo vap-profile [name] <name> wlan <1-16> [<text>]
  undo vap-profile name <name>
  undo wds-profile name <name>
  undo wids-profile name <name>
  undo wids-spoof-profile name <name>
  undo wids-whitelist-profile name <name>
  undo wired-port-profile name <name>
~ undo wmm <text>
~ user-isolate <text>
~ user-profile <name>
  user-profile name <name>
~ user-role <text>
~ user-vlan <number>
  vap-profile [name] <name> wlan <1-16>
  vap-profile [name] <name> wlan <1-16> [radio {all|<0-2>}]
  vap-profile name <name>
~ vlan <text>
  vlan <vlan-list>
~ vlan-assignment <text>
~ wapi <text>
~ wds-profile <name>
  wds-profile name <name>
  wep default-key <0-3>
  wep key <0-3> {wep-40|wep-104|wep-128} {pass-phrase|hex} <name>
~ wideband enable
~ wids
~ wids <text>
~ wids-profile <name>
  wids-profile name <name>
  wids-spoof-profile name <name>
  wids-whitelist-profile name <name>
~ wired-port-profile <name> <name> <number>
  wired-port-profile name <name>
~ wmi-server <text>
~ wmm <text>
~ wmm disable
  work-mode {normal|monitor|dual-band-monitor}
~ wpa ptk-update <text>
```

## Sections that are only stored (74)

```text
  <text>
  allow l2tp virtual-template <0-1023> [remote <rem>] [domain <name>]
  ca id <name>
~ certificate-check none
  common-name <text>
  control-vlan <number>
~ country <name>
  description <text>
~ email <name>
  encapsulation {vlan|ethernet}
~ enrollment self-signed
~ enrollment-url <text>
  entity <name>
~ fingerprint <text>
  flush send control-vlan <text>
~ fqdn <name>
  guard-timer <number>
  holdoff-timer <number>
  ike-peer <name>
~ ip-address <ip>
  key-id <0-63>
  load-balance instance <text>
~ locality <text>
~ mac-learning {enable|disable}
~ mandatory-chap
~ mandatory-lcp
  mtu <328-65535>
~ organization <text>
~ organization-unit <text>
~ password cipher <name>
  peer <ip> [negotiation-vc-id <1-4294967295>] [tnl-policy <name>] [upe]
  peer-public-key end
  pfs <name>
  port <interface> {master|slave}
  port <interface> {uplink|downlink [<1-24>]}
  proposal <name>
  protected-instance <text>
  protected-vlan reference-instance <text>
  public-key-code begin
  public-key-code end
* pwsignal bgp
  pwsignal ldp
  raps-mel <number>
  receive-tolerance <text>
  restore enable
  revertive {enable|disable}
  ring <1-64> enable
  ring <1-64> node-mode {master|transit|edge|assistant-edge} {primary-port <interface> secondary-port <interface> level <0-1>|common-port <interface> edge-port <interface>}
~ rsa local-key-pair <name>
~ sa duration <text>
~ security acl <number>
  shutdown
  smart-link enable
  smart-link group <1-48> uplink
  start l2tp ip <ip> [ip <ip>] {fullusername <name>|domain <name>}
~ state <text>
  tcp-algorithm-id <text>
  tcp-kind <28-255>
  timer hello-timer <1-10> fail-timer <3-30>
  timer recover-time <0-600>
  timer wtr <30-1200>
~ tnl-policy <name>
  tunnel authentication
~ tunnel avp-hidden
  tunnel name <name>
  tunnel password {simple|cipher} <name>
~ tunnel timer hello <number>
  undo key-id <0-63>
  undo peer <ip>
  undo ring <1-64> [enable]
  undo tunnel authentication
  version {v1|v2}
  vsi-id <1-4294967295>
  wtr-timer <number>
```

## Port group (1)

```text
  group-member <interface> [to <interface>] [<interface>] [<interface>] [<interface>]
```

## Common configuration commands (4)

```text
  clear configuration candidate
  commit [description <text>]
  quit
  return
```

## What is not simulated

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
