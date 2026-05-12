"use client";

import { Component, ReactNode } from "react";
import { Streamdown } from "streamdown";

class MarkdownBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function AssistantMarkdown({ content }: { content: string }) {
  return (
    <MarkdownBoundary fallback={<span className="whitespace-pre-wrap">{content}</span>}>
      <Streamdown className="max-w-none text-sm leading-6 text-slate-100">{content}</Streamdown>
    </MarkdownBoundary>
  );
}
