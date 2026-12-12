# ユーザーに必要な操作(一つずつ)
**A. 非公開リポジトリの作成(GitHub の画面)**
1. https://github.com/new を開く。
2. Owner: 12kodakara / Repository name: `vgame-collector`。
3. **Private** を選ぶ。
4. 「Add a README」「.gitignore」「license」は**すべて選ばない**(空のリポジトリで作る)。
5. **Create repository** を押す。作成できたら Claude Code に「作成した」と伝える。
**B. APIキーの登録**: `api-key-setup.md` を参照(ユーザーが自分で入力。Claude Code に見せない)。
**C. 初期設定の確認**: 登録後、Actions → verify setup を実行して Summary を確認する。
**D. 費用の確認**: `budget-checklist.md`。

**E. 実機検証(API を使わない)— DISCOVER-187F-J**
重要: `collect-discovery` は `dry_run=true` でも実 API を呼びます(保存しないだけです)。また `max_api_units` は 1 以上で、0 は指定できません。このため、API を使わない検証には `collect-discovery` を実行せず、次の `verify mechanics (no API)` だけを実行してください。このワークフローは YOUTUBE_API_KEY を参照せず、モックの小さな JSON だけを使います。
1. https://github.com/12kodakara/vgame-collector/actions を開く。
2. 左の一覧から **verify mechanics (no API)** を選ぶ。(`collect-discovery` は選ばない)
3. 右上の **Run workflow** を押す。
4. 入力欄(tools_sha)は **空欄のまま**にする(tools.lock.json に固定した commit を自動で使う。手で入力しない)。
5. 緑の **Run workflow** を押す。
6. 実行が終わるまで待つ(2 つの job で数分)。終わったら Success か Failure かを Claude Code に伝える。Failure のときは失敗したステップ名と、そのステップのログの最後の数行(Secret や ID が含まれないか確認してから)を伝える。
7. 続けて **janitor** も試す場合は、同じ手順で `janitor` を選び、入力欄は空欄のまま実行する。何も削除しないのが正常。
禁止: `collect-discovery` の実行、schedule の有効化、予算の変更。
