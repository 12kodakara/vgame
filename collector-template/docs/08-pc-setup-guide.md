# 各PCの初期設定手順書(案。コマンドは実行していない)
前提: Git for Windows・VS Code・Claude Code が入っている。管理者権限は不要。Node.js は任意(会社PCは無し)。
1. **作業フォルダを決める**(任意の場所、例: ドキュメント内の `Claude`)。以下は相対で表記。
2. 公開リポジトリ: 既存の `vgame` フォルダがあれば再cloneしない。無ければ `git clone https://github.com/12kodakara/vgame.git vgame`(初回はブラウザで GitHub 認証)。
3. 非公開リポジトリ(作成後): `git clone https://github.com/12kodakara/vgame-collector.git vgame-collector`(同じ認証。read は本人のみ)。
4. VS Code で `vgame` を開く(`vgame-collector` はワークスペースに追加)。
5. Claude Code を起動し、`/resume`(後述の再開コマンド案)を実行する。
6. 初回動作確認(Claude Code が実行): `git --version`、`powershell -Version`、`git fetch`、`git status`、Node.js の有無表示(無ければ「テストは Actions で実行」と案内)、`handoff/current.md` の読み込み。APIキー・トークンの入力は求めない。
7. 会社PC: Node.js・管理者権限・追加ソフトは使わない。PowerShell 7 が無くても PowerShell 5.1 で動作するスクリプトだけを使い、他は Actions に任せる。
自動化できる範囲: 3〜6 の確認は Claude Code に任せられる。ユーザー操作は「clone」と「ブラウザでの GitHub 認証」だけ。
