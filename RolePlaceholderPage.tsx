import React from "react";
import { useNavigate } from "react-router-dom";

export function RolePlaceholderPage(props: {
  title: string;
  description: string;
  features: string[];
}) {
  const navigate = useNavigate();

  return (
    <div className="page">
      <div className="container">
        <div className="brand" style={{ justifyContent: "flex-start" }}>
          <div className="brand__logo" aria-hidden="true">
            <img src="/school-logo.png" alt="Логотип школы" className="brand__logoImg" />
          </div>
          <div className="brand__title">{props.title}</div>
        </div>

        <div className="placeholderPanel">
          <h2 className="placeholderTitle">Демо: {props.title}</h2>
          <p className="placeholderText">{props.description}</p>

          <div style={{ height: 12 }} />

          <ul style={{ margin: 0, paddingLeft: 18, color: "#6b7280" }}>
            {props.features.map((f, idx) => (
              <li key={idx} style={{ lineHeight: 1.7 }}>
                {f}
              </li>
            ))}
          </ul>

          <div style={{ height: 18 }} />

          <button
            type="button"
            className="btn"
            onClick={() => navigate("/")}
            style={{ width: "auto", display: "inline-block", paddingLeft: 18, paddingRight: 18 }}
          >
            Назад к выбору ролей
          </button>
        </div>
      </div>
    </div>
  );
}

