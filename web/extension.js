import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

const EXTENSION_NAME = "LayoutStudioForMOSSImage";
const TARGET_NODE_CLASS = "LayoutStudioMOSSImageNode"; // Must match NODE_CLASS_MAPPINGS key in nodes.py
const STUDIO_IFRAME_SRC = "/layout-studio-moss-image-comfy-node/standalone_app/Layout_Studio_for_MOSS_Image_Comfy_Node.html?comfy=1"; // Must match __init__.py route

app.registerExtension({
    name: EXTENSION_NAME,
    setup() {
        api.addEventListener("moss.layout.character_masks.warning", (event) => {
            const message = event?.detail?.message;
            if (!message) return;

            if (app.extensionManager?.toast?.add) {
                app.extensionManager.toast.add({
                    severity: "warn",
                    summary: "MOSS Layout Character Masks",
                    detail: message,
                    life: 7000,
                });
            } else {
                console.warn("[MOSS Layout Character Masks]", message);
            }
        });
    },
    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (nodeData.name !== TARGET_NODE_CLASS) return;

        const onNodeCreated = nodeType.prototype.onNodeCreated;
        nodeType.prototype.onNodeCreated = function () {
            const result = onNodeCreated ? onNodeCreated.apply(this, arguments) : undefined;

            // Hide width/height widgets on the node face while keeping them in this.widgets for serialization/execution
            for (const hiddenName of ["width", "height"]) {
                const w = this.widgets?.find((widget) => widget.name === hiddenName);
                if (w) {
                    w.type = "hidden";
                    w.computeSize = () => [0, -4];
                    w.hidden = true;
                }
            }

            if (!this.widgets?.some((w) => w.name === "Open Layout Studio")) {
                this.addWidget("button", "Open Layout Studio", null, () => {
                    const jsonWidget = this.widgets?.find((w) => w.name === "JSON prompt");
                    const widthWidget = this.widgets?.find((w) => w.name === "width");
                    const heightWidget = this.widgets?.find((w) => w.name === "height");
                    if (!jsonWidget) {
                        console.error("The Layout Studio for MOSS-Image: 'JSON prompt' widget not found.");
                        return;
                    }
                    openStudioModal(jsonWidget, widthWidget, heightWidget);
                });
            }
            return result;
        };
    },
});

function openStudioModal(jsonWidget, widthWidget, heightWidget) {
    // 1. Create dark background overlay
    const overlay = document.createElement("div");
    Object.assign(overlay.style, {
        position: "fixed",
        inset: "0",
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        zIndex: "9999",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "auto",
    });

    // 2. Create resizable modal container box
    const modalBox = document.createElement("div");
    Object.assign(modalBox.style, {
        width: "92vw",
        height: "90vh",
        minWidth: "600px",
        minHeight: "400px",
        maxWidth: "98vw",
        maxHeight: "98vh",
        resize: "both",
        overflow: "hidden",
        border: "2px solid #444",
        borderRadius: "10px",
        backgroundColor: "#111",
        display: "flex",
        flexDirection: "column",
        boxShadow: "0 10px 25px rgba(0,0,0,0.5)",
        position: "relative",
        pointerEvents: "auto",
    });

    // 3. Create close "X" button
    const closeBtn = document.createElement("button");
    closeBtn.textContent = "×";
    Object.assign(closeBtn.style, {
        position: "absolute",
        top: "8px",
        right: "12px",
        background: "transparent",
        border: "none",
        color: "#aaa",
        fontSize: "24px",
        fontWeight: "bold",
        cursor: "pointer",
        zIndex: "10000",
        lineHeight: "1",
        padding: "0",
    });
    closeBtn.onmouseover = () => (closeBtn.style.color = "#fff");
    closeBtn.onmouseout = () => (closeBtn.style.color = "#aaa");
    closeBtn.onclick = () => cleanup();

    modalBox.appendChild(closeBtn);

    // 4. Load HTML Studio inside iframe
    const iframe = document.createElement("iframe");
    iframe.src = STUDIO_IFRAME_SRC;
    Object.assign(iframe.style, {
        width: "100%",
        height: "100%",
        flex: "1",
        border: "none",
        backgroundColor: "#111",
    });

    modalBox.appendChild(iframe);
    overlay.appendChild(modalBox);
    document.body.appendChild(overlay);

    // 5. Send saved JSON once loaded
    iframe.onload = () => {
        const parsedW = Number(widthWidget?.value);
        const parsedH = Number(heightWidget?.value);
        iframe.contentWindow?.postMessage(
            {
                type: "LOAD_MOSS_JSON",
                payload: jsonWidget.value,
                width: Number.isFinite(parsedW) && parsedW > 0 ? parsedW : undefined,
                height: Number.isFinite(parsedH) && parsedH > 0 ? parsedH : undefined,
            },
            window.location.origin
        );
    };

    // 6. Handle messages back from iframe
    const messageHandler = (event) => {
        if (event.origin !== window.location.origin) {
            return;
        }
        if (event.data?.type === "SAVE_MOSS_JSON") {
            jsonWidget.value = event.data.payload;
            if (typeof jsonWidget.callback === "function") {
                jsonWidget.callback(jsonWidget.value);
            }

            const nextWidth = Number(event.data.width);
            if (widthWidget && Number.isFinite(nextWidth) && nextWidth > 0) {
                widthWidget.value = nextWidth;
                if (typeof widthWidget.callback === "function") {
                    widthWidget.callback(widthWidget.value);
                }
            }

            const nextHeight = Number(event.data.height);
            if (heightWidget && Number.isFinite(nextHeight) && nextHeight > 0) {
                heightWidget.value = nextHeight;
                if (typeof heightWidget.callback === "function") {
                    heightWidget.callback(heightWidget.value);
                }
            }

            cleanup();
        } else if (event.data?.type === "CLOSE_STUDIO_MOSS") {
            cleanup();
        }
    };

    const cleanup = () => {
        window.removeEventListener("message", messageHandler);
        if (overlay && overlay.parentNode) {
            overlay.remove();
        }
    };

    window.addEventListener("message", messageHandler);
}
