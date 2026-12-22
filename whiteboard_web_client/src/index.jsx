import React from "react";
import { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import * as signalR from "@microsoft/signalr";
const rootNode = document.getElementById("app"); 
const root = ReactDOM.createRoot(rootNode);
const element = React.createElement("h1", null, "Hello METANIT.COM");
root.render(element);
const radioMode = document.getElementById("radio-mode");


///////////////////////////////////SignalR/////////////////////////////////////


const connection = new signalR.HubConnectionBuilder()
    .withUrl("http://192.168.100.106:5260/chat")
    .withAutomaticReconnect()
    .configureLogging(signalR.LogLevel.Information)
    .build();

document.getElementById("sendBtn").addEventListener("click", function () {
    const username = document.getElementById("userName").value;
    const message = document.getElementById("message").value;

    connection.invoke("Sending_a_Message_to_Clients", username, message)
        .catch(function (err) {
            return console.error(err.toString());
        });
});

connection.on("Receive_a_Message_to_Clients", function (username, message) {
    const userNameElem = document.createElement("b");
    userNameElem.textContent = `${username}: `;

    const elem = document.createElement("p");
    elem.appendChild(userNameElem);
    elem.appendChild(document.createTextNode(message));

    const firstElem = document.getElementById("chatroom").firstChild;
    document.getElementById("chatroom").insertBefore(elem, firstElem);
});

try {
    await connection.start();
    document.getElementById("sendBtn").disabled = false;
} catch (error) {
    console.error("Ошибка подключения SignalR:", error);
}

///////////////////////////////////Canvas/////////////////////////////////////

const canvas = document.getElementById('paintCanvas');
const ctx = canvas.getContext('2d');
const colorPicker = document.getElementById('colorPicker');
const lineWidth = document.getElementById('lineWidth');
const clearBtn = document.getElementById('clearBtn');

clearBtn.addEventListener('click', () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
});


radioMode.addEventListener("change", (e) => {
    const value = radioMode["drone"].value;

    switch (value) {
        case "paint":
            ctx.globalCompositeOperation = 'source-over';
            break;
        case "erase":
            ctx.globalCompositeOperation = 'destination-out';
            break;
    }
});

///////////////////////////////////////////////////////////////////////////////////


let current_Stroke_for_internal_drawing = null;
let current_Stroke_for_sending = null;


function getPoint(event) {
    const rect = canvas.getBoundingClientRect();

    return {
        "x": parseFloat((event.clientX - rect.left) / rect.width),
        "y": parseFloat((event.clientY - rect.top) / rect.height),
    };
}

canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    current_Stroke_for_internal_drawing = getStrokeObject(event);
    current_Stroke_for_sending = getStrokeObject(event);


});

function getStrokeObject(event) {
    return {
        "color": colorPicker.value,
        "width": parseInt(lineWidth.value, 10),
        "points": [getPoint(event)],
    };
}

canvas.addEventListener("pointermove", async (event) => {
    if (!current_Stroke_for_internal_drawing) return;
    current_Stroke_for_internal_drawing["points"].push(getPoint(event));
    current_Stroke_for_sending["points"].push(getPoint(event));



    drawStroke(ctx, canvas, current_Stroke_for_internal_drawing);
    if (ctx.globalCompositeOperation == 'source-over') {
        await connection.invoke("Sending_a_Stroke_to_Clients", current_Stroke_for_sending);
        current_Stroke_for_sending["points"] = current_Stroke_for_sending["points"].slice(1);
    }


});

canvas.addEventListener("pointerup", async () => {
    if (!current_Stroke_for_internal_drawing) return;
    current_Stroke_for_internal_drawing = null;
    current_Stroke_for_sending = null;
});

function drawStroke(ctx, canvas, stroke) {
    if (stroke.points.length === 0) return;


    ctx.save();
    let c;
    if (stroke.color.includes("FF")) {
        c = "#" + stroke.color.slice(3);
    }
    else {
        c = stroke.color;
    }

    ctx.strokeStyle = c
    ctx.lineWidth = stroke.width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();

    let first = stroke.points[0];

    /////////////////////////////////////
    if (first.x > 1 && first.y > 1) {
        first.x = stroke.points[1].x;
        first.y = stroke.points[1].y;
    }
    /////////////////////////////////////



    ctx.moveTo(first.x * canvas.width, first.y * canvas.height);

    for (const point of stroke.points) {
        ctx.lineTo(point.x * canvas.width, point.y * canvas.height);
    }

    ctx.stroke();
    ctx.restore();
}

connection.on("Receive_a_Stroke_to_Clients", (stroke) => {
    drawStroke(ctx, canvas, stroke);
});


