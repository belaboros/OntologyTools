import { render } from "preact";
import { App, httpClient } from "./index.ts";
import "./styles.css";

render(<App client={httpClient()} />, document.getElementById("app") as HTMLElement);
