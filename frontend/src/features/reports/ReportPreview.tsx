import { CopyOutlined } from "@ant-design/icons";
import { Button, Empty, message, Tooltip } from "antd";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";

import type { Report } from "./api";

/** Safely renders Markdown and copies the original source without enabling raw HTML. */
export function ReportPreview({ report }: { report: Report | null }) {
  const [messageApi, contextHolder] = message.useMessage();
  if (!report) {
    return <div className="report-preview report-preview--empty"><Empty description="请选择报告查看内容" /></div>;
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report.content_markdown);
      messageApi.success("报告内容已复制");
    } catch {
      messageApi.error("复制失败，请手动选择内容。");
    }
  };
  return (
    <article className="report-preview">
      {contextHolder}
      <header className="report-preview__header">
        <span>报告生成时间：{report.generated_at}</span>
        <Tooltip title="复制 Markdown">
          <Button type="text" icon={<CopyOutlined />} aria-label="复制报告" onClick={copy} />
        </Tooltip>
      </header>
      <div className="report-preview__markdown">
        <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{report.content_markdown}</ReactMarkdown>
      </div>
    </article>
  );
}
