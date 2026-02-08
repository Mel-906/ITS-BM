/**
 * OpenBD API クライアント
 * ISBN から書籍情報を取得
 */

const OPENBD_API_URL = "https://api.openbd.jp/v1/get";

/**
 * OpenBD API から取得した書籍情報
 */
export interface OpenBDBook {
  isbn: string;
  title: string;
  author: string | null;
  publisher: string | null;
  publishedDate: string | null;
  coverUrl: string | null;
  description: string | null;
  pageCount: number | null;
}

/**
 * OpenBD API のレスポンス型（必要な部分のみ）
 */
interface OpenBDResponse {
  onix?: {
    RecordReference?: string;
    DescriptiveDetail?: {
      TitleDetail?: {
        TitleElement?: {
          TitleText?: {
            content?: string;
          };
        };
      };
      Contributor?: Array<{
        PersonName?: {
          content?: string;
        };
      }>;
      Extent?: Array<{
        ExtentValue?: number;
      }>;
    };
    PublishingDetail?: {
      Imprint?: {
        ImprintName?: string;
      };
      Publisher?: {
        PublisherName?: string;
      };
      PublishingDate?: Array<{
        Date?: string;
      }>;
    };
    CollateralDetail?: {
      TextContent?: Array<{
        Text?: string;
      }>;
    };
  };
  summary?: {
    isbn?: string;
    title?: string;
    author?: string;
    publisher?: string;
    pubdate?: string;
    cover?: string;
  };
}

/**
 * ISBN から書籍情報を取得
 * @param isbn - ISBN（10桁または13桁）
 * @returns 書籍情報（見つからない場合は null）
 */
export async function lookupByIsbn(isbn: string): Promise<OpenBDBook | null> {
  try {
    // ISBN の正規化（ハイフン除去）
    const normalizedIsbn = isbn.replace(/-/g, "");

    const response = await fetch(`${OPENBD_API_URL}?isbn=${normalizedIsbn}`);

    if (!response.ok) {
      console.error(`OpenBD API error: ${response.status} ${response.statusText}`);
      return null;
    }

    const data = (await response.json()) as OpenBDResponse[];

    // レスポンスが空または null の場合
    if (!data || data.length === 0 || data[0] === null) {
      return null;
    }

    const book = data[0];

    // summary がある場合は summary から取得（簡易版）
    if (book.summary) {
      const summary = book.summary;

      // onix からより詳細な情報を取得
      const onix = book.onix;
      const descriptiveDetail = onix?.DescriptiveDetail;
      const publishingDetail = onix?.PublishingDetail;
      const collateralDetail = onix?.CollateralDetail;

      // ページ数の取得
      let pageCount: number | null = null;
      if (descriptiveDetail?.Extent && descriptiveDetail.Extent.length > 0) {
        pageCount = descriptiveDetail.Extent[0].ExtentValue ?? null;
      }

      // 説明文の取得
      let description: string | null = null;
      if (collateralDetail?.TextContent && collateralDetail.TextContent.length > 0) {
        description = collateralDetail.TextContent[0].Text ?? null;
      }

      // 出版日の取得（より正確な形式）
      let publishedDate: string | null = summary.pubdate ?? null;
      if (publishingDetail?.PublishingDate && publishingDetail.PublishingDate.length > 0) {
        const date = publishingDetail.PublishingDate[0].Date;
        if (date) {
          // YYYYMMDD 形式を YYYY-MM-DD に変換
          if (date.length === 8) {
            publishedDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
          } else if (date.length === 6) {
            publishedDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-01`;
          } else {
            publishedDate = date;
          }
        }
      }

      return {
        isbn: summary.isbn ?? normalizedIsbn,
        title: summary.title ?? "不明",
        author: summary.author ?? null,
        publisher: summary.publisher ?? null,
        publishedDate,
        coverUrl: summary.cover ?? null,
        description,
        pageCount,
      };
    }

    // summary がない場合は onix から取得
    if (book.onix) {
      const onix = book.onix;
      const descriptiveDetail = onix.DescriptiveDetail;
      const publishingDetail = onix.PublishingDetail;
      const collateralDetail = onix.CollateralDetail;

      const title =
        descriptiveDetail?.TitleDetail?.TitleElement?.TitleText?.content ?? "不明";

      // 著者の取得
      let author: string | null = null;
      if (descriptiveDetail?.Contributor && descriptiveDetail.Contributor.length > 0) {
        const authors = descriptiveDetail.Contributor.map(
          (c) => c.PersonName?.content
        ).filter(Boolean);
        author = authors.length > 0 ? authors.join(", ") : null;
      }

      // 出版社の取得
      let publisher: string | null = null;
      if (publishingDetail?.Imprint?.ImprintName) {
        publisher = publishingDetail.Imprint.ImprintName;
      } else if (publishingDetail?.Publisher?.PublisherName) {
        publisher = publishingDetail.Publisher.PublisherName;
      }

      // 出版日の取得
      let publishedDate: string | null = null;
      if (publishingDetail?.PublishingDate && publishingDetail.PublishingDate.length > 0) {
        const date = publishingDetail.PublishingDate[0].Date;
        if (date) {
          if (date.length === 8) {
            publishedDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
          } else if (date.length === 6) {
            publishedDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-01`;
          } else {
            publishedDate = date;
          }
        }
      }

      // ページ数の取得
      let pageCount: number | null = null;
      if (descriptiveDetail?.Extent && descriptiveDetail.Extent.length > 0) {
        pageCount = descriptiveDetail.Extent[0].ExtentValue ?? null;
      }

      // 説明文の取得
      let description: string | null = null;
      if (collateralDetail?.TextContent && collateralDetail.TextContent.length > 0) {
        description = collateralDetail.TextContent[0].Text ?? null;
      }

      return {
        isbn: onix.RecordReference ?? normalizedIsbn,
        title,
        author,
        publisher,
        publishedDate,
        coverUrl: null, // onix には cover URL がない
        description,
        pageCount,
      };
    }

    return null;
  } catch (error) {
    console.error("OpenBD API lookup failed:", error);
    return null;
  }
}
