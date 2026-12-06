/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "botForwarded",
    commands: ["botf"],
    categories: ["debug"],
}

const msg1 = {
    messageContextInfo: {
        threadId: [

        ],
        deviceListMetadata: {
            senderKeyIndexes: [

            ],
            recipientKeyIndexes: [

            ],
            senderKeyHash: Buffer.from("9TBAcAmuUReEvA==", "base64"),
            senderTimestamp: 1788160401,
            recipientKeyHash: Buffer.from("WaVIiNrFdNvFtQ==", "base64"),
            recipientTimestamp: 1788139080
        },
        deviceListMetadataVersion: 2,
        messageSecret: Buffer.from("U7BGnObxdFFw8xsuXmKJZl4eavk9PjvtLb5UUD3ikEA=", "base64"),
        botMetadata: {
            verificationMetadata: {
                proofs: [
                    {
                        certificateChain: [
                            Buffer.from("MIICpzCCAk6gAwIBAgIUF0QNLm2M5G62FfTOY4le6N9vi4IwCgYIKoZIzj0EAwIweTEiMCAGA1UEAwwZTWV0YSBXQSBTUyBJbnQgQ0EgMjAyNS0wOTELMAkGA1UEBhMCVVMxEzARBgNVBAgMCkNhbGlmb3JuaWExEzARBgNVBAcMCk1lbmxvIFBhcmsxHDAaBgNVBAoME01ldGEgUGxhdGZvcm1zIEluYy4wHhcNMjYwODI5MTgzMTUxWhcNMjcwMzE3MTgzMjAxWjAeMRwwGgYDVQQDDBNzdmM6d2EtYm90LW1zZy1sZWFmMCowBQYDK2VwAyEANaSgR3hZ7Nr2YhrlUA51KE2Ndgn280yVXfZr22LlLQ2jggE8MIIBODALBgNVHQ8EBAMCB4AwHQYDVR0OBBYEFNbDxuZVKG2DVIKm+MXjC4+wmi/9MIG0BgNVHSMEgawwgamAFO81YRGUWbuc0xuufO+lFiYAOjGOoXukeTB3MSAwHgYDVQQDDBdNZXRhIFdBIEZlYXR1cmUgUm9vdCBDQTELMAkGA1UEBhMCVVMxEzARBgNVBAgMCkNhbGlmb3JuaWExEzARBgNVBAcMCk1lbmxvIFBhcmsxHDAaBgNVBAoME01ldGEgUGxhdGZvcm1zIEluYy6CFEZvL5Zv8AJ8duOmVC+Foy7F4yg7MFMGCysGAQQBgsAVAgIQBEQMQlVSSTptcmw6Ly9jZXJ0aWZpY2F0ZV9zZXJ2aWNlLndoYXRzYXBwX3NpbXBsZV9zaWduYWwvU2VyaWFsTnVtYmVyczAKBggqhkjOPQQDAgNHADBEAiBg+vUht7+cGeulQqb2brUUROSvVnLaxd20/7Zq5H5TZgIgP+azoCLHPSzRmxNlg/ouB047tSf0b+T7PTsGeNbZ8Dw=", "base64"),
                            Buffer.from("MIIDeDCCAx2gAwIBAgIURm8vlm/wAnx246ZUL4WjLsXjKDswCgYIKoZIzj0EAwIwdzEgMB4GA1UEAwwXTWV0YSBXQSBGZWF0dXJlIFJvb3QgQ0ExCzAJBgNVBAYTAlVTMRMwEQYDVQQIDApDYWxpZm9ybmlhMRMwEQYDVQQHDApNZW5sbyBQYXJrMRwwGgYDVQQKDBNNZXRhIFBsYXRmb3JtcyBJbmMuMB4XDTI1MDkwNDE4MDU0OVoXDTI3MDkwNDE4MDU0OVoweTEiMCAGA1UEAwwZTWV0YSBXQSBTUyBJbnQgQ0EgMjAyNS0wOTELMAkGA1UEBhMCVVMxEzARBgNVBAgMCkNhbGlmb3JuaWExEzARBgNVBAcMCk1lbmxvIFBhcmsxHDAaBgNVBAoME01ldGEgUGxhdGZvcm1zIEluYy4wWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAATs+c+UVhvMBZzu4AHndKKTZASPLp2vUt1g84aUpdOFqmqCs5KEJ8Sxhi8F9GX4P7rPLjfOwfFJRA6yrp+2cX0zo4IBgzCCAX8wHQYDVR0OBBYEFO81YRGUWbuc0xuufO+lFiYAOjGOMIG0BgNVHSMEgawwgamAFNO7KMTVSYUxkL6VS3LyWJw7m76zoXukeTB3MSAwHgYDVQQDDBdNZXRhIFdBIEZlYXR1cmUgUm9vdCBDQTELMAkGA1UEBhMCVVMxEzARBgNVBAgMCkNhbGlmb3JuaWExEzARBgNVBAcMCk1lbmxvIFBhcmsxHDAaBgNVBAoME01ldGEgUGxhdGZvcm1zIEluYy6CFALbuULsZlYXxk/Cz5I35uNJkpdAMA4GA1UdDwEB/wQEAwIBhjASBgNVHRMBAf8ECDAGAQH/AgEAMEUGA1UdHwQ+MDwwOqA4oDaGNGh0dHBzOi8vbWV0YS5wdWJsaWNrZXlpbmZyYS5jb20vYXJsL3doYXRzYXBwX2ZlYXR1cmUwIAYIKwYBBQUHAQEEFDASMBAGCCsGAQUFBzABhgROb25lMBoGCWCGSAGG+EIBDQQNFgtPbmNhbGw6IHBraTAKBggqhkjOPQQDAgNJADBGAiEAq7Ycf2W/cSA2Ni3L0sgYmPmlRxkPcMgOm+ZRgkiQsdwCIQD2XRUvySFSRYJSfyQW2m4ka8N9gJ8KRMD1KTwyXghXHQ==", "base64")
                        ],
                        version: 1,
                        useCase: 1,
                        signature: Buffer.from("2yr8TcukmjZwMC+sOhendJ9l+4yU/fG1VxekRKEaKQ9KD1O9KM1+hO7qQiI2aAst4Pqj/Q0ZDUDxVUQmJWhDBg==", "base64")
                    }
                ]
            }
        }
    },
    botForwardedMessage: {
        message: {
            richResponseMessage: {
                submessages: [
                    {
                        messageType: 2,
                        messageText: "​"
                    }
                ],
                messageType: 1,
                unifiedResponse: {
                    data: Buffer.from("eyJyZXNwb25zZV9pZCI6ImRjOGEyNTNiLWMxYWQtNDdiYy1iYjE0LTM2NzA0ODlmNDE4YyIsInNlY3Rpb25zIjpbeyJ2aWV3X21vZGVsIjp7InByaW1pdGl2ZSI6eyJ0ZXh0IjoiXHUyMDBiIiwiX190eXBlbmFtZSI6IkdlbkFJTWFya2Rvd25UZXh0VVhQcmltaXRpdmUifSwiX190eXBlbmFtZSI6IkdlbkFJU2luZ2xlTGF5b3V0Vmlld01vZGVsIn19XX0=", "base64")
                },
                contextInfo: {
                    mentionedJid: [

                    ],
                    groupMentions: [

                    ],
                    statusAttributions: [

                    ],
                    forwardingScore: 1,
                    isForwarded: true,
                    expiration: 7776000,
                    ephemeralSettingTimestamp: 1773527159,
                    disappearingMode: {
                        initiator: 1,
                        trigger: 2,
                        initiatedByMe: true
                    },
                    forwardedAiBotMessageInfo: {
                        botJid: "867051314767696@bot"
                    },
                    forwardOrigin: 4
                }
            }
        }
    }
}

plugin.execute = async (ctx) => {
    const { client, jid } = ctx

    const r1 = await client.message.send(jid, msg1, {
        additionalAttributes: {
            type: "text"
        }
    }
    )



    // const r1 = await client.message.send(jid,

    //     {
    //         messageContextInfo: {
    //             threadId: [

    //             ],
    //             deviceListMetadata: {
    //                 senderKeyIndexes: [

    //                 ],
    //                 recipientKeyIndexes: [

    //                 ],
    //                 senderKeyHash: Buffer.from("9TBAcAmuUReEvA==", "base64"),
    //                 senderTimestamp: 1788156696,
    //                 recipientKeyHash: Buffer.from("WaVIiNrFdNvFtQ==", "base64"),
    //                 recipientTimestamp: 1788139080
    //             },
    //             deviceListMetadataVersion: 2,
    //             messageSecret: Buffer.from("IZfMk5vZhdSh03OfUDJ0aAdD50wWfq+lbttfyPeyqmA=", "base64"),
    //             botMetadata: {
    //                 verificationMetadata: {
    //                     proofs: [
    //                         {
    //                             certificateChain: [
    //                                 Buffer.from("MIICpzCCAk6gAwIBAgIUF0QNLm2M5G62FfTOY4le6N9vi4IwCgYIKoZIzj0EAwIweTEiMCAGA1UEAwwZTWV0YSBXQSBTUyBJbnQgQ0EgMjAyNS0wOTELMAkGA1UEBhMCVVMxEzARBgNVBAgMCkNhbGlmb3JuaWExEzARBgNVBAcMCk1lbmxvIFBhcmsxHDAaBgNVBAoME01ldGEgUGxhdGZvcm1zIEluYy4wHhcNMjYwODI5MTgzMTUxWhcNMjcwMzE3MTgzMjAxWjAeMRwwGgYDVQQDDBNzdmM6d2EtYm90LW1zZy1sZWFmMCowBQYDK2VwAyEANaSgR3hZ7Nr2YhrlUA51KE2Ndgn280yVXfZr22LlLQ2jggE8MIIBODALBgNVHQ8EBAMCB4AwHQYDVR0OBBYEFNbDxuZVKG2DVIKm+MXjC4+wmi/9MIG0BgNVHSMEgawwgamAFO81YRGUWbuc0xuufO+lFiYAOjGOoXukeTB3MSAwHgYDVQQDDBdNZXRhIFdBIEZlYXR1cmUgUm9vdCBDQTELMAkGA1UEBhMCVVMxEzARBgNVBAgMCkNhbGlmb3JuaWExEzARBgNVBAcMCk1lbmxvIFBhcmsxHDAaBgNVBAoME01ldGEgUGxhdGZvcm1zIEluYy6CFEZvL5Zv8AJ8duOmVC+Foy7F4yg7MFMGCysGAQQBgsAVAgIQBEQMQlVSSTptcmw6Ly9jZXJ0aWZpY2F0ZV9zZXJ2aWNlLndoYXRzYXBwX3NpbXBsZV9zaWduYWwvU2VyaWFsTnVtYmVyczAKBggqhkjOPQQDAgNHADBEAiBg+vUht7+cGeulQqb2brUUROSvVnLaxd20/7Zq5H5TZgIgP+azoCLHPSzRmxNlg/ouB047tSf0b+T7PTsGeNbZ8Dw=", "base64"),
    //                                 Buffer.from("MIIDeDCCAx2gAwIBAgIURm8vlm/wAnx246ZUL4WjLsXjKDswCgYIKoZIzj0EAwIwdzEgMB4GA1UEAwwXTWV0YSBXQSBGZWF0dXJlIFJvb3QgQ0ExCzAJBgNVBAYTAlVTMRMwEQYDVQQIDApDYWxpZm9ybmlhMRMwEQYDVQQHDApNZW5sbyBQYXJrMRwwGgYDVQQKDBNNZXRhIFBsYXRmb3JtcyBJbmMuMB4XDTI1MDkwNDE4MDU0OVoXDTI3MDkwNDE4MDU0OVoweTEiMCAGA1UEAwwZTWV0YSBXQSBTUyBJbnQgQ0EgMjAyNS0wOTELMAkGA1UEBhMCVVMxEzARBgNVBAgMCkNhbGlmb3JuaWExEzARBgNVBAcMCk1lbmxvIFBhcmsxHDAaBgNVBAoME01ldGEgUGxhdGZvcm1zIEluYy4wWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAATs+c+UVhvMBZzu4AHndKKTZASPLp2vUt1g84aUpdOFqmqCs5KEJ8Sxhi8F9GX4P7rPLjfOwfFJRA6yrp+2cX0zo4IBgzCCAX8wHQYDVR0OBBYEFO81YRGUWbuc0xuufO+lFiYAOjGOMIG0BgNVHSMEgawwgamAFNO7KMTVSYUxkL6VS3LyWJw7m76zoXukeTB3MSAwHgYDVQQDDBdNZXRhIFdBIEZlYXR1cmUgUm9vdCBDQTELMAkGA1UEBhMCVVMxEzARBgNVBAgMCkNhbGlmb3JuaWExEzARBgNVBAcMCk1lbmxvIFBhcmsxHDAaBgNVBAoME01ldGEgUGxhdGZvcm1zIEluYy6CFALbuULsZlYXxk/Cz5I35uNJkpdAMA4GA1UdDwEB/wQEAwIBhjASBgNVHRMBAf8ECDAGAQH/AgEAMEUGA1UdHwQ+MDwwOqA4oDaGNGh0dHBzOi8vbWV0YS5wdWJsaWNrZXlpbmZyYS5jb20vYXJsL3doYXRzYXBwX2ZlYXR1cmUwIAYIKwYBBQUHAQEEFDASMBAGCCsGAQUFBzABhgROb25lMBoGCWCGSAGG+EIBDQQNFgtPbmNhbGw6IHBraTAKBggqhkjOPQQDAgNJADBGAiEAq7Ycf2W/cSA2Ni3L0sgYmPmlRxkPcMgOm+ZRgkiQsdwCIQD2XRUvySFSRYJSfyQW2m4ka8N9gJ8KRMD1KTwyXghXHQ==", "base64")
    //                             ],
    //                             version: 1,
    //                             useCase: 1,
    //                             signature: Buffer.from("VKOU/IGpihCc8rmTE6KxCyz6oyJgQZdeNX/H3pQOiwCw1FBl8TWTbX9cZz6XYiieRe31nYkQEjbCl/pbFeK0Dw==", "base64")
    //                         }
    //                     ]
    //                 }
    //             }
    //         },
    //         botForwardedMessage: {
    //             message: {
    //                 richResponseMessage: {
    //                     submessages: [
    //                         {
    //                             messageType: 2,
    //                             messageText: "please wait ~ angelina bot 🐾"
    //                         }
    //                     ],
    //                     messageType: 1,
    //                     unifiedResponse: {
    //                         data: Buffer.from("eyJyZXNwb25zZV9pZCI6IjI4YWZhZWE5LWRjMmMtNDczNS04OTNlLTU1NGE3MmU0ZWMxZSIsInNlY3Rpb25zIjpbeyJ2aWV3X21vZGVsIjp7InByaW1pdGl2ZSI6eyJ0ZXh0IjoicGxlYXNlIHdhaXQgfiBhbmdlbGluYSBib3QgXHVkODNkXHVkYzNlIiwiX190eXBlbmFtZSI6IkdlbkFJTWFya2Rvd25UZXh0VVhQcmltaXRpdmUifSwiX190eXBlbmFtZSI6IkdlbkFJU2luZ2xlTGF5b3V0Vmlld01vZGVsIn19XX0=", "base64")
    //                     },
    //                     contextInfo: {
    //                         mentionedJid: [

    //                         ],
    //                         groupMentions: [

    //                         ],
    //                         statusAttributions: [

    //                         ],
    //                         forwardingScore: 1,
    //                         isForwarded: true,
    //                         expiration: 7776000,
    //                         ephemeralSettingTimestamp: 1773527159,
    //                         disappearingMode: {
    //                             initiator: 1,
    //                             trigger: 2,
    //                             initiatedByMe: true
    //                         },
    //                         forwardedAiBotMessageInfo: {
    //                             botJid: "867051314767696@bot"
    //                         },
    //                         forwardOrigin: 4
    //                     }
    //                 }
    //             }
    //         }
    //     }

    //     , { additionalAttributes: { type: "text" } })

    // await new Promise((resolve)=>{
    //     setTimeout(() => {
    //         resolve()
    //     }, 2000);
    // })
    await client.message.send(jid, {
        botForwardedMessage: {
            message: {
                protocolMessage: {
                    key: {
                        remoteJid: jid,
                        fromMe: true,
                        id: r1.id
                    },
                    type: 14,
                    editedMessage: {

                        botForwardedMessage: {
                            message: {
                                richResponseMessage: {
                                    submessages: [

                                    ],
                                    messageType: 1,
                                    unifiedResponse: {
                                        data: Buffer.from("eyJyZXNwb25zZV9pZCI6ImQ4NzM3NjAxLTNmMGQtNGRiZi04MDUxLTQ1Y2UxNGRhMGRjNSIsInNlY3Rpb25zIjpbeyJ2aWV3X21vZGVsIjp7InByaW1pdGl2ZSI6eyJ0ZXh0IjoiaW5pIHRhYmVsIHJla29tZW5kYXNpIGZpbG0gMyBrb2xvbSB4IDMgYmFyaXM6IiwiX190eXBlbmFtZSI6IkdlbkFJTWFya2Rvd25UZXh0VVhQcmltaXRpdmUifSwiX190eXBlbmFtZSI6IkdlbkFJU2luZ2xlTGF5b3V0Vmlld01vZGVsIn19LHsidmlld19tb2RlbCI6eyJwcmltaXRpdmUiOnsicm93cyI6W3siaXNfaGVhZGVyIjp0cnVlLCJjZWxscyI6WyIqKkp1ZHVsIEZpbG0qKiIsIioqR2VucmUqKiIsIioqUmF0aW5nKioiXSwibWFya2Rvd25fY2VsbHMiOlt7InRleHQiOiIqSnVkdWwgRmlsbSoifSx7InRleHQiOiIqR2VucmUqIn0seyJ0ZXh0IjoiKlJhdGluZyoifV19LHsiaXNfaGVhZGVyIjpmYWxzZSwiY2VsbHMiOlsiSW50ZXJzdGVsbGFyIiwiU2NpLUZpIiwiOS4wLzEwIl0sIm1hcmtkb3duX2NlbGxzIjpbeyJ0ZXh0IjoiSW50ZXJzdGVsbGFyIn0seyJ0ZXh0IjoiU2NpLUZpIn0seyJ0ZXh0IjoiOS4wLzEwIn1dfSx7ImlzX2hlYWRlciI6ZmFsc2UsImNlbGxzIjpbIkluY2VwdGlvbiIsIlRocmlsbGVyIiwiOC44LzEwIl0sIm1hcmtkb3duX2NlbGxzIjpbeyJ0ZXh0IjoiSW5jZXB0aW9uIn0seyJ0ZXh0IjoiVGhyaWxsZXIifSx7InRleHQiOiI4LjgvMTAifV19LHsiaXNfaGVhZGVyIjpmYWxzZSwiY2VsbHMiOlsiVGhlIE1hcnRpYW4iLCJBZHZlbnR1cmUiLCI4LjUvMTAiXSwibWFya2Rvd25fY2VsbHMiOlt7InRleHQiOiJUaGUgTWFydGlhbiJ9LHsidGV4dCI6IkFkdmVudHVyZSJ9LHsidGV4dCI6IjguNS8xMCJ9XX1dLCJfX3R5cGVuYW1lIjoiR2VuQVRhYmxlVVhQcmltaXRpdmUifSwiX190eXBlbmFtZSI6IkdlbkFJU2luZ2xlTGF5b3V0Vmlld01vZGVsIn19LHsidmlld19tb2RlbCI6eyJwcmltaXRpdmUiOnsidGV4dCI6IlRhYmVsIGluaSBiZXJpc2kgYmViZXJhcGEgZmlsbSBkZW5nYW4gZ2VucmUgZGFuIHJhdGluZyBtYXNpbmctbWFzaW5nLiIsIl9fdHlwZW5hbWUiOiJHZW5BSU1hcmtkb3duVGV4dFVYUHJpbWl0aXZlIn0sIl9fdHlwZW5hbWUiOiJHZW5BSVNpbmdsZUxheW91dFZpZXdNb2RlbCJ9fV19", "base64")
                                        //data: Buffer.from("eyJyZXNwb25zZV9pZCI6ImZjY2M5MmY3LWVhZTMtNGE3My04MjFkLTUxZjdhYWIxYTgwZCIsInNlY3Rpb25zIjpbeyJ2aWV3X21vZGVsIjp7InByaW1pdGl2ZSI6eyJ0ZXh0IjoiIyBcdTI2YTEgUmVsYXkgU25pcHBldCIsIl9fdHlwZW5hbWUiOiJHZW5BSU1hcmtkb3duVGV4dFVYUHJpbWl0aXZlIn0sIl9fdHlwZW5hbWUiOiJHZW5BSVNpbmdsZUxheW91dFZpZXdNb2RlbCJ9fSx7InZpZXdfbW9kZWwiOnsicHJpbWl0aXZlIjp7InRleHQiOiJcdTIwMjIgVHlwZSAgICAgOiBleHRlbmRlZFRleHRNZXNzYWdlXG5cdTIwMjIgU291cmNlICAgOiBzdG9yZVxuXHUyMDIyIENoYXQgICAgIDogMTIwMzYzNC4uLi4uZy51c1xuXHUyMDIyIElEICAgICAgIDogQUNDRDI5My4uLi4uXG5cdTIwMjIgU2VuZGVyICAgOiA2MjgxMzM3MTk3MzM2XG5cdTIwMjIgQ2hpbGRyZW4gOiAwIiwiX190eXBlbmFtZSI6IkdlbkFJTWV0YWRhdGFUZXh0UHJpbWl0aXZlIn0sIl9fdHlwZW5hbWUiOiJHZW5BSVNpbmdsZUxheW91dFZpZXdNb2RlbCJ9fSx7Il9fdHlwZW5hbWUiOiJHZW5BSVVuaWZpZWRSZXNwb25zZVNlY3Rpb24iLCJ2aWV3X21vZGVsIjp7InByaW1pdGl2ZXMiOlt7InByb21wdF90ZXh0IjoiZXh0ZW5kZWRUZXh0TWVzc2FnZSIsInByb21wdF90eXBlIjoiU1VHR0VTVEVEX1BST01QVCIsIl9fdHlwZW5hbWUiOiJHZW5BSUZvbGxvd1VwU3VnZ2VzdGlvblBpbGxQcmltaXRpdmUifSx7InByb21wdF90ZXh0IjoiMTIwMzYzNDExODM0NTE1MzcyQGcudXMiLCJwcm9tcHRfdHlwZSI6IlNVR0dFU1RFRF9QUk9NUFQiLCJfX3R5cGVuYW1lIjoiR2VuQUlGb2xsb3dVcFN1Z2dlc3Rpb25QaWxsUHJpbWl0aXZlIn0seyJwcm9tcHRfdGV4dCI6IkFDQ0QyOTNCQjhERTREQTk4RkFGMDFCQTBFOUU3NTgyIiwicHJvbXB0X3R5cGUiOiJTVUdHRVNURURfUFJPTVBUIiwiX190eXBlbmFtZSI6IkdlbkFJRm9sbG93VXBTdWdnZXN0aW9uUGlsbFByaW1pdGl2ZSJ9XSwiX190eXBlbmFtZSI6IkdlbkFJSFNjcm9sbExheW91dFZpZXdNb2RlbCJ9fSx7InZpZXdfbW9kZWwiOnsicHJpbWl0aXZlIjp7Imxhbmd1YWdlIjoiamF2YXNjcmlwdCIsImNvZGVfYmxvY2tzIjpbeyJjb250ZW50IjoiPT4gY29ubi4iLCJ0eXBlIjoiREVGQVVMVCJ9LHsiY29udGVudCI6InJlbGF5TWVzc2FnZSIsInR5cGUiOiJNRVRIT0QifSx7ImNvbnRlbnQiOiIoXG4gIG0uY2hhdCxcbiAge1xuICAgIGV4dGVuZGVkVGV4dE1lc3NhZ2U6IHtcbiAgICAgIHRleHQ6ICIsInR5cGUiOiJERUZBVUxUIn0seyJjb250ZW50IjoiXCJ0ZXN0dHRcIiIsInR5cGUiOiJTVFIifSx7ImNvbnRlbnQiOiIsXG4gICAgICBwcmV2aWV3VHlwZTogIiwidHlwZSI6IkRFRkFVTFQifSx7ImNvbnRlbnQiOiIwIiwidHlwZSI6Ik5VTUJFUiJ9LHsiY29udGVudCI6IixcbiAgICAgIGNvbnRleHRJbmZvOiB7XG4gICAgICAgIGV4cGlyYXRpb246ICIsInR5cGUiOiJERUZBVUxUIn0seyJjb250ZW50IjoiNzc3NjAwMCIsInR5cGUiOiJOVU1CRVIifSx7ImNvbnRlbnQiOiIsXG4gICAgICAgIGRpc2FwcGVhcmluZ01vZGU6IHtcbiAgICAgICAgICBpbml0aWF0b3I6ICIsInR5cGUiOiJERUZBVUxUIn0seyJjb250ZW50IjoiMCIsInR5cGUiOiJOVU1CRVIifSx7ImNvbnRlbnQiOiIsXG4gICAgICAgICAgdHJpZ2dlcjogIiwidHlwZSI6IkRFRkFVTFQifSx7ImNvbnRlbnQiOiIwIiwidHlwZSI6Ik5VTUJFUiJ9LHsiY29udGVudCI6IlxuICAgICAgICB9XG4gICAgICB9LFxuICAgICAgaW52aXRlTGlua0dyb3VwVHlwZVYyOiAiLCJ0eXBlIjoiREVGQVVMVCJ9LHsiY29udGVudCI6IjAiLCJ0eXBlIjoiTlVNQkVSIn0seyJjb250ZW50IjoiXG4gICAgfSxcbiAgICBtZXNzYWdlQ29udGV4dEluZm86IHtcbiAgICAgIG1lc3NhZ2VTZWNyZXQ6ICIsInR5cGUiOiJERUZBVUxUIn0seyJjb250ZW50IjoiXCJURmxXSDdCUTlYRjl6NVdEWCsrdzRPVENCTVhleStZV1FKRk1ldlRFSDhzPVwiIiwidHlwZSI6IlNUUiJ9LHsiY29udGVudCI6IlxuICAgIH1cbiAgfSxcbiAge31cbikiLCJ0eXBlIjoiREVGQVVMVCJ9XSwiX190eXBlbmFtZSI6IkdlbkFJQ29kZVVYUHJpbWl0aXZlIn0sIl9fdHlwZW5hbWUiOiJHZW5BSVNpbmdsZUxheW91dFZpZXdNb2RlbCJ9fV19", "base64")
                                    },
                                    contextInfo: {


                                        forwardingScore: 1,
                                        isForwarded: true,
                                        forwardOrigin: 4,

                                        forwardedAiBotMessageInfo: {
                                            botJid: "0@bot"
                                        }

                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }, { additionalAttributes: { type: "text" } })
}

export default plugin
//                                botJid: "867051314767696@bot"
