<div align="center">

# Dev Kit

## Your app works in the demo. Will it survive real users?

**The open source master kit for building software end to end.**
From the first idea to the day you ship, and every nasty surprise in between.

**438 real-world failure scenarios &nbsp;·&nbsp; 1,768 checks &nbsp;·&nbsp; 12 playbooks &nbsp;·&nbsp; 100% offline**

![Dev Kit home screen](docs/images/home.png)

</div>

---

## The happy path is easy. Everything else is the job.

A user closes the app halfway through signup.
Someone taps "Pay" twice.
The network dies mid-upload.
One user opens another user's data.

Nobody writes these in the spec. Your users find them anyway.

**Dev Kit finds them first.**

## One kit. The whole journey.

| | Playbook | What it saves you from |
| --- | --- | --- |
| 00 | **Start here** | Building before you have thought it through |
| 01 | **Edge cases** | The 400+ ways real people break your flows |
| 02 | **Security** | Being the next breach headline |
| 03 | **Backend and APIs** | Double charges, lost requests, silent failures |
| 04 | **Database** | Messy data you can never clean up |
| 05 | **Frontend** | Screens that freeze, confuse or shut people out |
| 06 | **Mobile and app stores** | The rejection email, the night before launch |
| 07 | **Deployment** | "It worked on my machine" |
| 08 | **Privacy and compliance** | Legal trouble you did not see coming |
| 09 | **Testing** | Finding bugs from angry reviews |
| 10 | **AI guardrails** | Trusting AI code that only looks finished |
| 11 | **CS fundamentals** | The basics behind real bugs: time, money, text, concurrency, networks |

## Read less. Ship better.

- **Short by default.** Every item is a quick line. Open it when you want the full story.
- **Problem, then fix.** See what breaks and exactly what to do about it.
- **Tick it off.** Mark each check Done, Not needed, or Gap. Know where you stand at a glance.
- **Find anything in seconds.** One search across the whole kit.
- **One view per project.** Keep every project's ticks separate and compare them side by side.
- **Your coding agent keeps score.** Ask Claude Code to use Dev Kit and it records what it checked, and why.
- **Yours alone.** No account. No cloud. No tracking. It works on a plane.

![Dev Kit checklist](docs/images/checklist.png)

## Use it with Claude Code

Install the skill once, from the cloned folder:

```bash
node scripts/devkit.mjs install-skill
```

It never runs on its own. In a session where you want it, type `/dev-kit` or say "use dev kit". Claude checks your code against the list and marks each item Done, Gap or Not needed. Done and Gap need the file and line that show it, and the run ends with **SHIP** or **NOT YET**. The project shows up in the app and updates while Claude works.

## Built for people who ship

- **Solo builders** who are the whole team.
- **Students** who want to build like professionals.
- **Teams** who are tired of fixing the same bug twice.
- **AI-assisted developers** who move fast and want to stay out of trouble.

## Get it in a minute

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone https://github.com/kunal202426/dev-kit.git
cd dev-kit
npm install
npm run dev:renderer
```

Then open [localhost:5173](http://localhost:5173) and start ticking.

Want the desktop app or want to change how it works? See the [developer guide](docs/DEVELOPMENT.md).

## Open source, for everyone

Use it. Fork it. Teach with it. Add the bug that cost you a weekend, so it never costs anyone else one.

Ideas and fixes are welcome: [open an issue](https://github.com/kunal202426/dev-kit/issues) or send a pull request.

Released under the [MIT License](LICENSE).

---

<div align="center">

**A feature is not done when the demo works. It is done when it survives real users.**

If Dev Kit saves you one bad night, give it a star.

</div>
