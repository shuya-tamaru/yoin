# 余韻 — YOIN

[作品を見る](https://shuya-tamaru.github.io/yoin/)

押す、引く、弾く。指を離したあとも光と音が残る、10の動く彫刻。Three.js と Web Audio API で制作しています。

main への push で GitHub Actions がテストとビルドを行い、dist の内容を GitHub Pages に公開します。

## 起動

プロジェクト直下で実行します。依存関係を導入済みなら `pnpm dev` だけで起動できます。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

- [通常表示](http://127.0.0.1:5173/) では全作品が画面に合わせて並びます。上部の作品名で単体表示に切り替え、「全体」、右上の矢印、Esc キーで初期視点に戻ります。
- 第3作 Resonance はタップまたはドラッグで弾きます。各作品は操作中の動きに応じて発光します。
- 第4作 Zephyr はカーテンを左右になでて離すと、なでた方向へ波が進み、上端のひだから順に光が立ちのぼります。
- 第5作 Snap はハリセンを左右にしならせて離すと、反対側へ振り抜く瞬間に上端全体から光が飛びます。
- 第6作 Kresling は天板または側面を下にドラッグします。上から一段ずつ折れ、離すと上端の頂点を順に光が巡ります。展示は4段×16枚で固定です。
- 第7作 Latch は本体または Press を押すたびに一段ずつロックします。4段目で全段が跳ね上がり、Charge がゼロに戻ります。
- 第8作 Cascade は立方体をタップするか、表面をなぞります。触れたタイルから隣へ波が伝わります。Ripple ボタンでも起動できます。
- 第9作 Zigzag は左右どちらかの端を外に引いて離します。4つの菱形が閉じると、両端から中央へ光と金属音が走ります。
- 第10作 Facet は三角形をタップするか、下に押して離します。20枚の面が開き、光の芯が現れます。
- 右上の Settings で全作品の反発、粒子量、光量、発光色を変更できます。Rebound は 0〜400%、Particles は 0〜200% で、どちらも初期値は 200% です。Reset で初期値に戻ります。
- [複数配置のテスト](http://127.0.0.1:5173/?demo=pair) では同じシーンに Aureole を2つ置きます。球体に触れると操作対象が変わります。
- 球体は下へ押し、巻貝は右へ引き出します。離すと反発して光を放出します。背景ドラッグとホイールでは視点は動きません。手動操作後は再生ボタンで自動再生に戻ります。
- ポート使用中は Vite が表示する URL を使います。確認は `pnpm check`、本番出力は `pnpm build` です。

## Sound

作品に触れるか、左上のスピーカーでアンビエントが始まります。発音後は同じボタンでミュートできます。Settings の Volume で音量を変更できます。手動操作時だけ、変形量に合わせた音と離したときの反発音が重なります。自動再生では作品ごとの効果音は鳴りません。

## Volute

巻貝は Three.js で生成します。形状の編集は src/mechanisms/volute/spiral.js、発光と巻き戻りは同じ階層の index.js を参照してください。

## Blender（Aureole）

表示に必要な GLB は同梱しています。編集元の Blender ファイルは公開対象外です。手元に編集元がある場合は、保存してから PowerShell で Web 用の GLB を再生成します。

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' -b blender/01-aureole/Aureole.blend --python-exit-code 1 -P scripts/export.py
pnpm check
pnpm build
```

GLB は形状、UV、モーフを渡します。発光、粒子、布の見え方はブラウザで調整します。
