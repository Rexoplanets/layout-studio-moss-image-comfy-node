class LayoutStudioMOSSImageNode:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "JSON prompt": ("STRING", {"multiline": True, "default": "{}"}),
            },
            "optional": {
                "width": ("INT", {"default": 1024, "min": 128, "max": 4096, "step": 16}),
                "height": ("INT", {"default": 1024, "min": 128, "max": 4096, "step": 16}),
            },
        }

    RETURN_TYPES = ("STRING", "INT", "INT")
    RETURN_NAMES = ("JSON prompt", "width", "height")
    FUNCTION = "output_layout"
    CATEGORY = "MOSS-Image"

    def output_layout(self, **kwargs):
        layout_json = kwargs.get("JSON prompt", "{}")
        width = int(kwargs.get("width", 1024))
        height = int(kwargs.get("height", 1024))
        return (layout_json, width, height)


NODE_CLASS_MAPPINGS = {
    "LayoutStudioMOSSImageNode": LayoutStudioMOSSImageNode,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "LayoutStudioMOSSImageNode": "The Layout Studio for MOSS-Image",
}
