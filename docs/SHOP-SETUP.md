# オンラインショップの開店手順

設定が終わるまで、ショップはお客様に表示されません（`/shop` は404、メニューにも出ません）。

## 1. データベース
適用済みです（2026-12-31、Supabase の the-revenant）。作業は不要です。
内容は `supabase/migrations/20261231115353_add_shop.sql`（商品・設定・注文のテーブルと、写真の保存先 `product-images`）。

## 2. Stripe
1. アカウントを作り、事業者情報を登録します。
2. 開発者 → Webhook で、送信先 `https://www.the-revenant.co.jp/api/stripe/webhook` を追加します。
   `the-revenant.co.jp` から `www` へ転送される場合があるため、転送されない方のURLを使ってください。
   選ぶイベント:
   - `checkout.session.completed`
   - `checkout.session.expired`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `charge.refunded`

## 3. Vercel の環境変数

| 名前 | 内容 | 必須 |
| --- | --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase の service_role（secret）キー | ○ |
| `STRIPE_SECRET_KEY` | テストは `sk_test_…`、本番は `sk_live_…` | ○ |
| `STRIPE_WEBHOOK_SECRET` | Webhook の署名シークレット `whsec_…`（テストと本番で別） | ○ |
| `RESEND_API_KEY` | 自動メール（Resend） | 任意 |
| `SHOP_MAIL_FROM` | 差出人。例 `THE REVENANT <shop@the-revenant.co.jp>`。Resendでドメイン認証が必要 | 任意 |
| `SHOP_PREVIEW` | `1` で「開店する」がオフでも表示。**Preview 環境だけ**に設定 | 任意 |

これらはすべて秘密の値です。`NEXT_PUBLIC_` は付けないでください。設定後は再デプロイが必要です。

メールを設定しない場合、注文の確認とお客様への連絡は手動になります。

## 4. 管理画面
1. `/admin/shop` … 送料、販売責任者、電話番号、発送時期、返品条件などを入力
2. `/admin/products` … 商品を登録
3. テスト用のStripeキーで一度購入を通し、`/admin/shop/orders` に【テスト】の注文が出ることを確認
4. 本番のキーとWebhookシークレットに差し替え、「開店する」をオンにして保存

プレビュー環境も本番と同じデータベースを使うため、テスト購入でも在庫が減ります。確認後に戻してください。

## 在庫と注文の動き
- 「お支払いへ進む」を押した時点で在庫を確保し、約30分支払いがなければ自動で戻します。
- 返金は Stripe の管理画面で行います。全額返金は注文にも反映されますが、在庫は手動で戻します。
- 支払方法はクレジットカードのみ、送料は全国一律です。
