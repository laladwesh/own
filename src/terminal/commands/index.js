// Command registry: one file per command, collected here.
import help from "./help.js";
import man from "./man.js";
import ls from "./ls.js";
import cd from "./cd.js";
import pwd from "./pwd.js";
import cat from "./cat.js";
import tree from "./tree.js";
import open from "./open.js";
import history from "./history.js";
import clear from "./clear.js";
import exit from "./exit.js";
import whoami from "./whoami.js";
import neofetch from "./neofetch.js";
import git from "./git.js";
import hire from "./hire.js";
import bg from "./bg.js";
import map from "./map.js";
import route from "./route.js";
import trace from "./trace.js";
import xxd from "./xxd.js";
import tenprint from "./10print.js";
import reseed from "./reseed.js";
import broadcast from "./broadcast.js";
import meshCmd from "./mesh.js";
import traffic from "./traffic.js";
import chaos from "./chaos.js";
import gravity from "./gravity.js";
import bsod from "./bsod.js";
import festival from "./festival.js";
import npx from "./npx.js";
import dig from "./dig.js";
import k9s from "./k9s.js";
import resistor from "./resistor.js";
import bin from "./bin.js";
import hex from "./hex.js";
import ohm from "./ohm.js";
import snake from "./snake.js";
import sudo from "./sudo.js";
import rm from "./rm.js";
import date from "./date.js";
import kubectl from "./kubectl.js";
import docker from "./docker.js";
import gh from "./gh.js";
import systemctl from "./systemctl.js";
import helm from "./helm.js";
import terraform from "./terraform.js";
import uptime from "./uptime.js";
import top from "./top.js";
import daemonCmd from "./daemon.js";
import grep from "./grep.js";
import wc from "./wc.js";
import head from "./head.js";
import sort from "./sort.js";
import fortune from "./fortune.js";
import daemonsay from "./daemonsay.js";
import curl from "./curl.js";
import deploy from "./deploy.js";
import ssh from "./ssh.js";
import tour from "./tour.js";
import ping from "./ping.js";
import vim from "./vim.js";
import typespeed from "./typespeed.js";
import htop from "./htop.js";
import theme from "./theme.js";
import hi from "./hi.js";
import achievements from "./achievements.js";
import journalctl from "./journalctl.js";
import incidents from "./incidents.js";
import ghostOa from "./ghost-oa.js";
import oaCheck from "./oa-check.js";
import agnigarh from "./agnigarh.js";
import notesCmd from "./notes.js";
import nowCmd from "./now.js";
import replay from "./replay.js";
import status from "./status.js";
import who from "./who.js";
import presenceCmd from "./presence.js";
import wall from "./wall.js";
import autoclear from "./autoclear.js";
import tuneCmd from "./tune.js";
import tty from "./tty.js";
import explainCmd from "./explain.js";
import glossaryCmd from "./glossary.js";
import kill from "./kill.js";
import chmod from "./chmod.js";
import make from "./make.js";
import sleepCmd from "./sleep.js";
import attend from "./attend.js";
import sl from "./sl.js";
import gti from "./gti.js";
import follow from "./follow.js";
import placementsCmd from "./placements.js";
import gateCmd from "./gate.js";
import mail from "./mail.js";

export const commands = [
  help, man, ls, cd, pwd, cat, tree, open, history, clear, autoclear, tuneCmd, explainCmd, glossaryCmd, exit,
  whoami, neofetch, git, hire, bg, map, route, trace, xxd, tenprint, reseed, broadcast, meshCmd, traffic, festival, npx, dig, journalctl, incidents, ghostOa, oaCheck, agnigarh, notesCmd, nowCmd, replay, status, who, presenceCmd, wall,
  placementsCmd, gateCmd,
  kubectl, k9s, docker, gh, systemctl, helm, terraform, uptime, top,
  resistor, bin, hex, ohm,
  grep, wc, head, sort, theme,
  deploy, htop, ssh, tour, ping, curl, mail, hi,
  snake, typespeed, achievements,
  sudo, rm, date, daemonCmd, daemonsay, fortune, vim,
  kill, chmod, make, sleepCmd, attend, sl, gti, tty, follow,
  chaos, gravity, bsod,
];

export const byName = Object.fromEntries(commands.flatMap((c) => [c.name, ...(c.aliases ?? [])].map((n) => [n, c])));
