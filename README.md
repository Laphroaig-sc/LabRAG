# LabRAG 🧠

LabRAGは、手元の文書を知識源にして質問に回答するRAGチャットボットです。

## Note

以前のバージョンではGoogle APIの埋め込みモデルを利用していましたが、Hugging Faceの `intfloat/multilingual-e5-large` モデルを直接ロードする方式に変更しました。この変更に伴い、一部機能は現在改修中です。

-----

## ✨ 主な特徴

  - 📚 **独自ナレッジ**: `knowledge`フォルダ内の文書を知識源として質問に回答します。
  - ⚡ **ストリーミング**: 回答をリアルタイムで一文字ずつスムーズに表示します。
  - 🖥️ **多機能UI**: 会話履歴の管理、名称変更、削除が可能です。

-----

## 🛠️ 技術スタック

| カテゴリ | 技術 |
| :--- | :--- |
| **バックエンド** | Python 3.11, FastAPI, LangChain |
| **LLM** | Google Gemini |
| **埋め込みモデル** | Hugging Face (`intfloat/multilingual-e5-large`) |
| **ベクトルDB** | FAISS |
| **環境管理** | Conda |

-----

## 🚀 セットアップ

### 1\. 必要条件

  - Python 3.11
  - Conda
  - Google AI StudioのAPIキー

### 2\. 環境構築

```bash
# 1. リポジトリをクローン
git clone https://github.com/Laphroaig-sc/LabRAG.git
cd LabRAG

# 2. APIキーを環境変数に設定
export GOOGLE_API_KEY="YOUR_API_KEY"

# 3. Conda環境を作成して有効化
conda env create -f environment.yml
conda activate rag-chatbot
```

### 3\. ベクトルDBの構築

`knowledge`フォルダ内の文書をベクトル化します。

```bash
python build_index.py
```

**※ナレッジを追加・更新した際は、再度このコマンドを実行する必要があります。**

-----

## ▶️ 実行方法

### 1\. バックエンドサーバーの起動

```bash
uvicorn main:app --reload
```

サーバーが `http://127.0.0.1:8000` で起動します。

### 2\. フロントエンドサーバーの起動

**別のターミナルを開き**、`frontend` ディレクトリでサーバーを起動します。

```bash
cd frontend
python -m http.server 8080
```

### 3\. アクセス

ブラウザで `http://localhost:8080` を開いてください。
