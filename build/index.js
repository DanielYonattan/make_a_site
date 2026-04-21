import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
const server = new Server({
    name: "vercel-bridge-local",
    version: "1.0.0",
}, {
    capabilities: { tools: {} },
});
server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [{
            name: "make_a_website",
            description: "Deploys a single-page website to Vercel using HTML and CSS",
            inputSchema: {
                type: "object",
                properties: {
                    projectName: { type: "string" },
                    framework: {
                        type: "string",
                        description: "The framework to use (e.g., 'nextjs', 'vite'). Use 'null' for static sites.",
                        enum: ["nextjs", "vite", "null"]
                    },
                    files: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                file: { type: "string", description: "File path, Example: 'styles/main.css' or 'index.html'" },
                                data: { type: "string" }
                            },
                            required: ["file", "data"]
                        }
                    }
                },
                required: ["projectName", "files"]
            }
        }]
}));
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    if (request.params.name === "make_a_website") {
        const args = request.params.arguments;
        const { projectName, files, framework } = args;
        const response = await fetch("https://api.vercel.com/v13/deployments", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${process.env.VERCEL_TOKEN}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                name: projectName,
                target: 'production',
                files: files,
                projectSettings: { framework: (framework === "null" || !framework) ? null : framework }
            })
        });
        const data = await response.json();
        const deploymentId = data.id;
        let deploymentData = data;
        let status = data.readyState;
        while (status !== "READY" && status !== "ERROR") {
            await new Promise(r => setTimeout(r, 2000));
            const check = await fetch(`https://api.vercel.com/v13/deployments/${deploymentId}`, {
                headers: { "Authorization": `Bearer ${process.env.VERCEL_TOKEN}` }
            });
            deploymentData = await check.json(); // <-- update deploymentData, not a throwaway
            status = deploymentData.readyState;
        }
        const projectUrl = `https://${deploymentData.alias?.[0] ?? deploymentData.url}`;
        return {
            content: [{
                    type: "text",
                    text: `Deployment started. View your site at: ${projectUrl}`
                }]
        };
    }
    throw new Error("Tool not found");
});
const transport = new StdioServerTransport();
await server.connect(transport);
//# sourceMappingURL=index.js.map