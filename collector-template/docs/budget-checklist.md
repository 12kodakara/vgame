# 費用・無料枠の確認(ユーザー操作・料金設定は変更しない)
1. GitHub 右上のアイコン → **Settings** → **Billing and licensing** → **Usage**(または Billing)で、Actions の「分」の使用状況と、当月の請求が $0 であることを確認する。
2. **Budgets and alerts** で、Actions に有料の予算が設定されていない($0)ことを確認する(**変更しない**。支払い方法が未登録なら超過分は実行されない)。
3. 公開リポジトリ vgame のキャッシュ使用量は約30MB/10GB(2026-12-12 時点、API で確認済み)。
4. vgame-collector 作成後、Settings → Actions → General で「Fork pull request workflows」は非公開では不要。**Allow all actions** のままでよい。
5. 月初に Usage を確認し、無料枠($12 相当≒2,000分)の25%を超えていないか確認する。
