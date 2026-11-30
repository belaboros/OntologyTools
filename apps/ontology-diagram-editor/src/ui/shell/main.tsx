// Browser entry point: mounts the app shell with the real server client, canvas text measuring
// and ELK in a Web Worker.
import { render } from "preact";
import { canvasMeasurer, createElkWorker } from "../diagram/index.ts";
import { App } from "./App.tsx";
import { httpClient } from "./api-client.ts";
import "./styles.css";

const root = document.getElementById("app");
if (root) render(<App client={httpClient()} measure={canvasMeasurer()} elk={createElkWorker()} />, root);
