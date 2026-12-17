import * as React from "react"
export const colors = ["#326fea", "#12845d", "#d65528"];
export function Stationery({ k }: { k: number }) {
  const col = colors[k],
    pale = ["#dae9ff", "#c3f2dd", "#ffdfc7"][k];
  return (
    <svg className="art" viewBox="0 0 155 116" aria-hidden>
      <defs>
        <linearGradient id={"g" + k} x2=".85" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor={pale} />
        </linearGradient>
        <linearGradient id={"f" + k} x2=".3" y2="1">
          <stop stopColor={["#75b1ff", "#50cd99", "#ff9a60"][k]} />
          <stop offset="1" stopColor={col} />
        </linearGradient>
      </defs>
      <g
        transform={"translate(27," + (k === 0 ? 9 : 19) + ") rotate(10 55 62)"}
      >
        <rect
          x="14"
          y="9"
          width={k === 0 ? 81 : 100}
          height="100"
          rx="8"
          fill={col}
          opacity=".25"
        />
        <g transform="rotate(-5 50 52)">
          <rect
            x="6"
            y="4"
            width={k === 0 ? 82 : 106}
            height="104"
            rx="7"
            fill={"url(#g" + k + ")"}
            stroke="white"
            strokeWidth="2"
          />
          {k === 0 ? (
            <g fill={col}>
              <rect x="19" y="17" width="32" height="5" rx="2" />
              <rect
                x="19"
                y="32"
                width="51"
                height="3"
                rx="1.5"
                opacity=".45"
              />
              {[45, 54, 63, 72, 81, 90].map((y, i) => (
                <rect
                  key={y}
                  x="19"
                  y={y}
                  width={i === 3 ? 41 : 56}
                  height="3"
                  rx="1"
                  opacity=".28"
                />
              ))}
            </g>
          ) : k === 1 ? (
            <g>
              <rect
                x="14"
                y="15"
                width="89"
                height="11"
                rx="2"
                fill="#51c794"
              />
              {Array.from({ length: 5 }, (_, y) =>
                [15, 46, 76].map((x) => (
                  <rect
                    key={x}
                    x={x}
                    y={31 + y * 13}
                    width="26"
                    height="9"
                    rx="1"
                    fill="#80dcb1"
                    opacity=".38"
                  />
                )),
              )}
              {[17, 34, 25, 49].map((h, i) => (
                <rect
                  key={i}
                  x={56 + i * 15}
                  y={83 - h}
                  width="10"
                  height={h}
                  rx="2"
                  fill="url(#f1)"
                />
              ))}
            </g>
          ) : (
            <g>
              <rect
                x="14"
                y="13"
                width="88"
                height="10"
                rx="2"
                fill="#ffc198"
              />
              <circle cx="75" cy="54" r="22" fill="#ffbe88" />
              <path fill="url(#f2)" d="M75 54V29a25 25 0 0 1 24 31Z" />
              <path d="M75 54 60 70a22 22 0 0 1 15-38Z" fill="#ff9353" />
              <circle cx="75" cy="54" r="11" fill="#fff3ea" />
            </g>
          )}
        </g>
      </g>
      <g transform="translate(16 55) rotate(-8 22 22)">
        <rect y="3" width="43" height="43" rx="10" fill={col} opacity=".22" />
        <rect width="43" height="43" rx="10" fill={"url(#f" + k + ")"} />
        <text
          x="21.5"
          y="31"
          fontFamily="Arial"
          fontSize="27"
          textAnchor="middle"
          fontWeight="bold"
          fill="white"
        >
          {"WXP"[k]}
        </text>
      </g>
    </svg>
  );
}
export function Slide({
  theme = 0,
  title = "年度经营分析报告",
  sub = "经营管理部   /   2026.12",
}: {
  theme?: number;
  title?: string;
  sub?: string;
}) {
  const id = React.useId();
  const [a, b, c] = [
    ["#122f74", "#2468dc", "#aecfff"],
    ["#073e43", "#16857c", "#9de5d6"],
    ["#782717", "#dc5730", "#ffd5b4"],
    ["#33276a", "#7559c8", "#d8cbff"],
  ][theme % 4];
  return (
    <svg viewBox="0 0 640 360" width="100%" className="cover">
      <defs>
        <linearGradient id={id} x2=".3" y2=".95">
          <stop stopColor="white" />
          <stop offset=".53" stopColor={c} stopOpacity=".36" />
          <stop offset="1" stopColor={c} />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill={"url(#" + id + ")"} />
      <circle cx="503" cy="126" r="57" fill="white" opacity=".94" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
        const y = 188 + n * 19,
          x = 490 + Math.sin(n * 3) * 85;
        return (
          <path
            key={n}
            d={
              "M0 " +
              (y + 24) +
              " Q96 " +
              (y + 4) +
              " 185 " +
              (y + 29) +
              " T355 " +
              (y + 12) +
              " C440 " +
              (y - 8) +
              " " +
              x +
              " " +
              (y - 78) +
              " 640 " +
              (y - 83 + Math.cos(n * 5) * 36) +
              "V360H0Z"
            }
            fill={[c, c, b, b, b, a, a, a][n]}
            opacity={0.25 + n * 0.084}
          />
        );
      })}
      {Array.from({ length: 22 }, (_, i) => (
        <path
          key={i}
          d={
            "M0 " +
            (290 + i * 4) +
            " C200 " +
            (400 + i * 3) +
            " 391 " +
            (187 + i * 7) +
            " 640 " +
            (213 + i * 4)
          }
          fill="none"
          stroke="#fff"
          strokeOpacity=".24"
        />
      ))}
      <g fill={a}>
        <rect x="45" y="46" width="28" height="5" />
        <text
          x="45"
          y="119"
          fontWeight="600"
          fontSize={title.length > 12 ? 26 : 36}
        >
          {title.slice(0, 17)}
        </text>
        <text x="46" y="158" fontSize="16">
          {sub.slice(0, 34)}
        </text>
      </g>
    </svg>
  );
}
export function Paper({ title }: { title: string }) {
  return (
    <div className="paper">
      <div className="letterhead">示 例 单 位</div>
      <h3>{title}</h3>
      {(title.includes("纪要")
        ? [
            "会议时间　12 月 17 日",
            "参会单位　经营管理部、各区域",
            "一、主要议题",
            "核对各区域当月销售情况，明确业绩差异。",
            "二、会议决定",
            "由经营管理部牵头，汇总下月行动清单。",
          ]
        : title.includes("请示")
          ? [
              "公司领导：",
              "为便于复核各单位业务数据，现就经营分析会有关事项请示如下。",
              "一、拟办事项",
              "本周五召开全体区域负责人会议。",
              "二、提请审议",
              "妥否，请批示。",
            ]
          : title.includes("报告")
            ? [
                "一、经营概况",
                "本月三大区域共实现销售实收 315 万元。",
                "二、区域表现",
                "华东、华北完成率均达到 110%。",
                "三、工作建议",
                "跟进华南地区本月业绩差异。",
              ]
            : [
                "各部门、各业务单位：",
                "根据年度经营工作安排，现将相关事项通知如下。",
                "一、工作安排",
                "请各单位结合实际情况，梳理工作进展，形成书面材料。",
                "二、报送要求",
                "请于本周五前完成材料汇总并提交办公室。",
              ]
      ).map((line) => (
        <p
          key={line}
          className={line.includes("、") && line[1] === "、" ? "ink" : ""}
        >
          {line}
        </p>
      ))}
      <div className="sign">
        综合办公室
        <br />
        2026 年 12 月 17 日
      </div>
    </div>
  );
}
export const cells = [
  ["部门", "目标（万元）", "实收（万元）", "完成率"],
  ["华东区", "120", "132", "110%"],
  ["华南区", "100", "95", "95%"],
  ["华北区", "80", "88", "110%"],
  ["合计", "300", "315", "105%"],
];
export function Sheet({ data = cells }: { data?: string[][] }) {
  return (
    <div className="sheet">
      <table>
        <thead>
          <tr>
            <th></th>
            {data[0].map((_, i) => (
              <th key={i}>{String.fromCharCode(65 + i)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i}>
              <th>{i + 1}</th>
              {row.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
