CRYPTFALL - 画像を追加する場所

■ 敵アイコン (対応済み: 置くだけで自動的に使われます)
  assets/enemies/<id>.png を置くと、戦闘画面の敵アイコンが差し替わります。
  id は敵の内部ID(下記一覧)。推奨サイズ: 200x200程度の透過PNG、正方形。

  雑魚: rat, skeleton, slime, bat, zombie, cultist, gargoyle, wraith, ogre, lich, chimera, dread_knight
  ボス: boss_gatekeeper, boss_countess, boss_dragon, boss_god

  例: assets/enemies/skeleton.png を置くと白骨兵の見た目が画像に置き換わります。
  画像が無い敵はこれまで通り自動生成の図形で表示されます。

■ 今後拡張しやすいポイント (現状は未対応・コードで拾う場所を用意してあります)
  ・ダンジョンの壁/床テクスチャ: js/dungeon.js の render() 内、WALL_SHADE/FLOOR_SHADE の
    色指定を画像パターンに差し替える形で拡張できます(現状は単色シェーディング)。
  ・パーティの顔グラフィック: js/battle.js の battle-party 描画部分、
    js/town.js の charCardHtml() にアイコン用の<img>を追加する形で拡張できます。
  ・タイトル画面の背景イラスト: index.html の #screen-title に背景画像を指定するだけでOK。

上記のいずれも、まずはこの assets フォルダに画像を置いてから
「◯◯の画像を反映して」とClaudeCodeに頼めば実装します。
