import React from "react";
import { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import * as signalR from "@microsoft/signalr";
import { MessagePackHubProtocol } from "@microsoft/signalr-protocol-msgpack";
const rootNode = document.getElementById("app"); 
const root = ReactDOM.createRoot(rootNode);
const element = React.createElement("h1", null, "Hello METANIT.COM");
root.render(element);
const radioMode = document.getElementById("radio-mode");


///////////////////////////////////SignalR/////////////////////////////////////


const connection = new signalR.HubConnectionBuilder()
    .withUrl("http://192.168.100.106:5260/chat")
    .withHubProtocol(new MessagePackHubProtocol())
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

connection.on("Receive_a_Message_that_a_new_client_has_connected", function (username) {

    const elem = document.createElement("p");
    elem.appendChild(document.createTextNode(username + " was connected"));

    const firstElem = document.getElementById("chatroom").firstChild;
    document.getElementById("chatroom").insertBefore(elem, firstElem);
});

try {
    await connection.start();
    document.getElementById("sendBtn").disabled = false;

    const elem = document.createElement("p");
    elem.appendChild(document.createTextNode("Successfully connected"));
    const firstElem = document.getElementById("chatroom").firstChild;
    document.getElementById("chatroom").insertBefore(elem, firstElem);

    await connection.invoke("A_signal_that_a_new_client_has_connected");

} catch (error) {
    console.error("Ошибка подключения SignalR:", error);
    const elem = document.createElement("p");
    elem.appendChild(document.createTextNode(error));
    const firstElem = document.getElementById("chatroom").firstChild;
    document.getElementById("chatroom").insertBefore(elem, firstElem);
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

    return [
        parseFloat((event.clientX - rect.left) / rect.width),// x [0]
        parseFloat((event.clientY - rect.top) / rect.height),// y [1]
    ];
}

canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    current_Stroke_for_internal_drawing = getStrokeObject(event);
    current_Stroke_for_sending = getStrokeObject(event);


});

function getStrokeObject(event) {
    return [
        colorPicker.value,
        parseInt(lineWidth.value, 10),
        [getPoint(event)],
    ];
}

canvas.addEventListener("pointermove", async (event) => {
    if (!current_Stroke_for_internal_drawing) return;
    current_Stroke_for_internal_drawing[2].push(getPoint(event));
    current_Stroke_for_sending[2].push(getPoint(event));



    drawStroke(ctx, canvas, current_Stroke_for_internal_drawing);
    if (ctx.globalCompositeOperation == 'source-over') {
          await connection.invoke("Sending_a_Stroke_to_Clients", current_Stroke_for_sending);
        current_Stroke_for_sending[2] = current_Stroke_for_sending[2].slice(1);
    }
});

canvas.addEventListener("pointerup", async () => {
    if (!current_Stroke_for_internal_drawing) return;
    current_Stroke_for_internal_drawing = null;
    current_Stroke_for_sending = null;
    await connection.invoke("Signal_for_the_Android_client_that_the_line_has_ended");
});

function drawStroke(ctx, canvas, stroke) {
    if (stroke[2].length === 0) return;


    ctx.save();
    let c;
    if (stroke[0].includes("FF")) {
        c = "#" + stroke[0].slice(3);
    }
    else {
        c = stroke[0];
    }

    ctx.strokeStyle = c;
    ctx.lineWidth = stroke[1];
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();

    let first = stroke[2][0];

    /////////////////////////////////////
    if (first[0] > 1 && first[1] > 1) {
        first[0] = stroke[2][1][0];
        first[1] = stroke[2][1][1];
    }
    /////////////////////////////////////




    ctx.moveTo(first[0] * canvas.width, first[1] * canvas.height);

    for (const point of stroke[2]) {
        ctx.lineTo(point[0] * canvas.width, point[1] * canvas.height);
    }

    ctx.stroke();
    ctx.restore();
}

connection.on("Receive_a_Stroke_to_Clients", (stroke) => {
    drawStroke(ctx, canvas, stroke);
});


