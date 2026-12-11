# APIキーの登録手順(ユーザーがGitHubの画面から直接入力する)
**APIキーをチャット・ファイル・ログ・資料に貼らない。** Claude Code にも見せない。
## 1. キーの用意(Google Cloud Console)
1. https://console.cloud.google.com/ → 既存のプロジェクト(現在 vgame で使っているもの)を選ぶ。
2. 「API とサービス」→「認証情報」。
   - 方針A(推奨): **新しいAPIキーを作成**し、収集専用にする。既存の公開リポジトリ用キーは、移行が終わったら削除できる(漏洩時の切り分けも容易)。割り当て(10,000/日)はプロジェクト単位で共有される。
   - 方針B: 既存のキーを再利用する(公開側の Secret と共存。公開側 workflow の停止後も残る)。
3. 作成したキーの「API の制限」で **YouTube Data API v3 だけ**に制限する。「アプリケーションの制限」は、GitHub のランナーの IP が変わるため設定しない(未確認: 現在の設定はユーザーの画面で要確認)。
## 2. GitHub に登録(vgame-collector リポジトリ)
1. https://github.com/12kodakara/vgame-collector → **Settings** → **Secrets and variables** → **Actions**。
2. **Repository secrets** の **New repository secret**。
3. Name: `YOUTUBE_API_KEY` / Secret: キーを貼り付け → **Add secret**。(貼り付けは自分のブラウザで。Claude Code には渡さない)
4. 登録の確認: Actions → **verify setup** を実行 → Summary に「Secret YOUTUBE_API_KEY の登録: true」と出る(値は表示されない。API は使わない)。
## 3. 変数(任意)
**Variables** に `TOOLS_SHA`(検証済みの公開 commit)を登録すると、定期実行でも固定された commit だけが実行される。値は lock と一致させる。
## 4. 漏洩・紛失時
キーを Google Cloud Console で削除して再発行 → Secret を更新 → Actions のログに値が無いか確認。PC 紛失時は GitHub の設定でその PC のセッションを失効(キーは PC に無い)。
