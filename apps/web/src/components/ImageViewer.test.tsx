import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ImageViewer from "./ImageViewer";

function renderViewer(onClose = vi.fn()) {
  render(<ImageViewer src="/uploads/a.jpg" alt="Post by @sam" caption="@sam" onClose={onClose} />);
  return onClose;
}

/** Drags one finger down the picture, from one height to another. */
function swipeDown(stage: HTMLElement, fromY: number, toY: number) {
  fireEvent.touchStart(stage, { touches: [{ clientY: fromY }] });
  fireEvent.touchMove(stage, { touches: [{ clientY: toY }] });
  fireEvent.touchEnd(stage, { changedTouches: [{ clientY: toY }] });
}

afterEach(() => {
  document.body.style.overflow = "";
});

describe("ImageViewer", () => {
  it("shows the picture and who posted it", () => {
    renderViewer();
    expect(screen.getByRole("img", { name: "Post by @sam" })).toHaveAttribute(
      "src",
      "/uploads/a.jpg",
    );
    expect(screen.getByText("@sam")).toBeInTheDocument();
  });

  it("closes with the close button", async () => {
    const onClose = renderViewer();
    await userEvent.click(screen.getByRole("button", { name: "Close image" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes with Escape", () => {
    const onClose = renderViewer();
    fireEvent(screen.getByLabelText("Post by @sam", { selector: "dialog" }), new Event("cancel"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes when the dark area is clicked, but not when the picture is", async () => {
    const onClose = renderViewer();
    await userEvent.click(screen.getByRole("img", { name: "Post by @sam" }));
    expect(onClose).not.toHaveBeenCalled();

    const stage = document.querySelector(".viewer-stage") as HTMLElement;
    await userEvent.click(stage);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("zooms in and out when the picture is clicked", async () => {
    renderViewer();
    const img = screen.getByRole("img", { name: "Post by @sam" });
    expect(img).not.toHaveClass("is-zoomed");
    await userEvent.click(img);
    expect(img).toHaveClass("is-zoomed");
    await userEvent.click(img);
    expect(img).not.toHaveClass("is-zoomed");
  });

  it("stops the page behind from scrolling, and restores it on close", () => {
    document.body.style.overflow = "auto";
    const { unmount } = render(<ImageViewer src="/a.jpg" alt="x" onClose={vi.fn()} />);
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe("auto");
  });

  it("closes when the picture is swiped down far enough", () => {
    const onClose = renderViewer();
    const stage = document.querySelector(".viewer-stage") as HTMLElement;
    swipeDown(stage, 100, 200);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("follows the finger while swiping down, and springs back on a short swipe", () => {
    const onClose = renderViewer();
    const stage = document.querySelector(".viewer-stage") as HTMLElement;
    fireEvent.touchStart(stage, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(stage, { touches: [{ clientY: 150 }] });
    expect(stage.style.transform).toBe("translateY(50px)");
    fireEvent.touchEnd(stage, { changedTouches: [{ clientY: 150 }] });
    expect(onClose).not.toHaveBeenCalled();
    expect(stage.style.transform).toBe("");
  });

  it("does not close on an upward swipe", () => {
    const onClose = renderViewer();
    const stage = document.querySelector(".viewer-stage") as HTMLElement;
    swipeDown(stage, 200, 100);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not close on a swipe down while zoomed in", async () => {
    const onClose = renderViewer();
    const img = screen.getByRole("img", { name: "Post by @sam" });
    await userEvent.click(img);
    expect(img).toHaveClass("is-zoomed");
    const stage = document.querySelector(".viewer-stage") as HTMLElement;
    swipeDown(stage, 100, 250);
    expect(onClose).not.toHaveBeenCalled();
  });
});
