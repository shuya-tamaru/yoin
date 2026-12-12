# 余韻 — YOIN

[日本語](README.md) · English　｜　[Open the gallery](https://shuya-tamaru.github.io/yoin/)

[![All ten YOIN sculptures with light streaming from Volute. Open the interactive gallery.](docs/yoin.jpg)](https://shuya-tamaru.github.io/yoin/)

Press, pull, flick, spin. Light and sound linger after you let go. YOIN is a collection of twelve kinetic sculptures built with Three.js and the Web Audio API.

## Explore the sculptures

Start by pulling the tip of the spiral shell to the right. Let go and watch a stream of light shoot from its opening as the shell curls back up.

Touch any sculpture in the gallery. On mobile, tap **作品一覧** (Works) at the top and choose a drawing for a closer look. Tap the sculpture’s name to reopen the menu, or use the arrows at the left and right edges to move to the previous or next work. Phones open on Aureole. On desktop, choose a name or number in the top bar. To see all twelve, choose **全体を表示** or **全体** (Show all), use the return arrow at the top right, or press Esc. Press Play to resume automatic motion after interacting.

| No. | Sculpture | What to try |
| --- | --- | --- |
| 01 | Aureole · 光球 | Press down and release. The fabric sphere swells and sheds light. |
| 02 | Volute · 巻貝 | Pull right and release to send a burst of light out of the shell. |
| 03 | Resonance · 共鳴 | Tap or flick in any direction to make the surface quiver. |
| 04 | Zephyr · 風幕 | Sweep sideways and release. Light rises from each pleat as the wave passes. |
| 05 | Snap · 張り扇 | Bend the fan sideways and release. Sparks fly from its edge as it swings back. |
| 06 | Kresling · 折り筒 | Press down to fold four tiers in sequence. Release to watch light travel around the rim. |
| 07 | Latch · 蓄光 | Tap the tower or **押す** (Press) to lock one tier at a time. All four spring up on the fourth tap. |
| 08 | Cascade · 波紋 | Tap or trace the tiles to send a ripple across the cube. You can also press **波を送る** (Send a wave). |
| 09 | Iris · 円環 | Pull outward to open the ring flat, or push inward to close it into a dome. Let go and it pulses, bursting into a ring of light as it snaps through rest. |
| 10 | Facet · 結晶 | Tap a face or press down and release. Twenty triangles open to reveal a glowing core. |
| 11 | Gyre · 独楽 | Trace a circle around the top and let go. It spins, wobbles as it slows, and comes to rest with a singing-bowl tone. Tap it or press **回す** (Spin) to spin it too. |
| 12 | Bellows · 蛇腹 | Pull up and release. The pleats fold back and breathe light from the top. |

To resume all sculptures after interacting with them, select **全再生** (Play all) beside the speaker at the top left. It keeps your current view and leaves sculptures already playing in motion.

## Sound and light

The gallery opens in silence. Select **Sound Off** at the top left to start the ambient music. Touch a sculpture to hear its sound effects. Select the speaker again to mute both. The default volume is 35%.

Open the settings at the top right to adjust volume, rebound, particle count, light intensity, and color. Rebound ranges from 0 to 400% and Particles from 0 to 200%. Both default to 200%. **Random** changes the light color. **Reset** restores all defaults.

## Run locally

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the [gallery](http://127.0.0.1:5173/) or [test two independent instances of Aureole](http://127.0.0.1:5173/?demo=pair). If the port is busy, use the URL printed by Vite.

Run `pnpm check` to test the sculptures and `pnpm build` to generate the production files. Each push to `main` triggers GitHub Actions to run the checks, build the site, and publish `dist` to GitHub Pages.

## Volute

Three.js generates the shell. Edit its shape in [spiral.js](src/mechanisms/volute/spiral.js) and its light and recoil in [index.js](src/mechanisms/volute/index.js).

## Blender export for Aureole

The repository includes the GLB needed to run the gallery. The editable Blender file is kept locally. If you have that file, save your edits and run the following in PowerShell to regenerate the GLB.

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' -b blender/01-aureole/Aureole.blend --python-exit-code 1 -P scripts/export.py
pnpm check
pnpm build
```

The GLB supplies the geometry, UVs, and morph targets. The browser handles lighting, particles, and fabric shading.
