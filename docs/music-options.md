# Music for the Workout App: Free Streaming Options (Verified 2026-07-14)

*All GitHub repos below were fetched live on 2026-07-14. Anything not independently verified is marked. One candidate failed verification (OuterTune) and is flagged, not buried.*

## 1. The short answer

You don't need to change anything: since you already stream Amazon Music, and the fitness app's media remote controls **whatever** is playing, your zero-effort path is to keep using it (Prime includes All-Access playlists at no extra cost). For a Spotify-style "unlimited skips, no ads, no subscription" experience that's fully clean, the best free path is **owning your music files** (ripped CDs, Bandcamp downloads) played by **Gramophone** or **Fossify Music Player** on your phone — with **Navidrome + Tempo** on your PC if the library outgrows the phone. The "free full-catalog streaming" apps on GitHub (SimpMusic, Spotube, etc.) work, are actively maintained, and cost nothing — but every one of them streams YouTube's catalog by impersonating the official client, which **clearly violates YouTube's Terms of Service**. That's your call to make, not mine to soft-pedal; details in Route B.

## 2. Three routes compared

| | A. Self-hosted (your files, streamed from your PC) | B. Free YouTube-catalog clients | C. Local files on the phone + OSS player |
|---|---|---|---|
| **Cost** | $0 software (GPL). Music files: rip CDs you own, Bandcamp (many name-your-price) | $0 | $0 software; same file sources as A |
| **Skip limits** | None — unlimited (Spotify's skip cap is a business rule, not a technical one) | None | None |
| **Background play** | Yes (all listed clients) | Yes | Yes |
| **Legality / integrity** | **Clean** — your own files, your own server. (Downloading music you don't own would be the gray area; ripping owned CDs and buying DRM-free is not.) | **Gray area, stated plainly:** these apps use YouTube's internal API against YouTube's ToS. No known legal action against personal-use listeners, but it deprives artists/Google of ad revenue the free tier is built on, and Google breaks these apps regularly. If ToS-compliance matters to you, skip this route. | **Clean** — same as A |
| **Setup effort** | Moderate: one .exe on the PC + one app from F-Droid; PC must be on (or use client offline downloads) | Low, but sideloading required (none are on the Play Store) and apps break/die often — 4 of 8 candidates checked were dead or dormant | **Lowest**: install one app, copy files to phone over USB |
| **Works with our media remote** | Yes — standard Android MediaSession | Yes | Yes — Gramophone and Fossify use modern media3 (code-verified, the gold standard for external control) |

## 3. Verified pick per route

**Route A — self-hosted**
- **Navidrome** (github.com/navidrome/navidrome) — #1. Single Windows .exe, point at a music folder. 22.3k stars, GPL-3.0, v0.63.2 released 2026-07-11. Verification: **held up.** Android client: **Tempo** (F-Droid, GPL-3.0, verified). Away-from-home: Tailscale free tier, or just use offline downloads.
- **Jellyfin + Finamp** (github.com/jellyfin/jellyfin) — #2, only if you also want movies/TV on the server. Both repos verified active; Finamp commits are current (Jul 2026) though its last stable release is Jan 2025.
- Dropped: **Ampache/Koel** (need a full PHP/web-server stack on Windows — server-admin territory), **Funkwhale** (Docker/Linux-oriented, worst Windows fit), **Gonic** (fine but no confirmed Windows binary; Navidrome does the same job easier). **Ultrasonic** is archived on GitHub; **Subtracks** hasn't released since 2022.

**Route B — YouTube-catalog streamers** (all verified live; **all violate YouTube ToS** — your integrity call)
- **SimpMusic** (github.com/maxrave-dev/SimpMusic) — most active (v1.5.1 on 2026-07-01, 9.9k stars), Android + Windows desktop, no login needed, on F-Droid.
- **Spotube** (github.com/KRTirtho/spotube) — biggest community (47.5k stars, v5.1.2 Jun 2026), Spotify-style UX; also gray on Spotify's ToS (uses a free Spotify account for metadata).
- **Metrolist** (github.com/mostafaalagamy/Metrolist) — polished, but officially in maintenance mode and **not on F-Droid** (sideload-only).
- **FAILED VERIFICATION — do not use for streaming: OuterTune.** Its maintainer announced (Feb 2026) YouTube Music support is being removed entirely; account playback has been broken since v0.9.4.1. Also dropped: **Harmony-Music** (dead, maintainer's own banner), **ViMusic and RiMusic** (both archived). This churn is structural — Google breaks these apps and hobbyists give up.

**Route C — local files on the phone**
- **Gramophone** (github.com/FoedusProgramme/Gramophone) — modern Material 3, v1.1.0 released 2026-07-07; built on androidx.media3 MediaSessionService (verified in its manifest — the exact standard our remote targets).
- **Auxio** (github.com/OxygenCobalt/Auxio) — polished and simple, v4.1.3 released 2026-07-09; MediaSessionCompat verified in code (older API, still fully remote-controllable).
- **Fossify Music Player** (github.com/FossifyOrg/Music-Player) — the simplest UX, privacy-first, modern media3 verified.
- Flagged: **Vinyl** (no release since Aug 2024), **Metro** (dormant since Apr 2023), **Retro Music** (fine, but has a Play Store "Pro" upsell — use the F-Droid build). Excluded: Oto Music and Musicolet (closed-source).

## 4. Recommended setup for James

1. **Keep Amazon Music for now.** If you have Prime, the included All-Access playlist tier is your zero-effort streaming option, and the fitness app's remote will control it out of the box. Nothing to install.
2. **Start an owned library on the side** (clean, permanent, no subscription can take it away):
   - Rip CDs you own with **fre:ac** (free, GPL, freac.org) on the PC — thrift-store CDs run $1–3.
   - Buy DRM-free downloads on **Bandcamp** (their help center confirms all downloads are DRM-free; many albums are name-your-price).
   - Free/legal extras: Free Music Archive, Jamendo (Creative Commons).
3. **Install Fossify Music Player** (simplest) or **Gramophone** (nicest) from F-Droid, copy your files to the phone's `Music/` folder over USB. Done — unlimited skips, background play, works offline at the gym, PC can be off.
4. **If the library gets big**, add **Navidrome** on the PC (download the Windows exe, point it at your music folder) + **Tempo** on the phone.
5. **Route B is available if you decide the trade-off is acceptable** — SimpMusic is the strongest pick — but I'm not recommending it as the default because it plainly breaks YouTube's ToS, and you asked me not to bury that.

## 5. Fitness-app tie-in

Nothing about the fitness app changes regardless of which route you pick. Amazon Music, Tempo, Finamp, Fossify, Gramophone, Auxio, and even the YouTube-family apps all publish a standard Android MediaSession (Gramophone and Fossify on the modern media3 stack — verified in their code; the others via MediaSessionCompat, which Android bridges to the same system framework). The planned MediaSessionManager remote on the active-workout screen sends play/pause/next to whatever is playing, so every option here is a drop-in — pick music on integrity and convenience, not compatibility.