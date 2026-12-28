"""Passes 127.0.0.1:8081 (HTTP) to the Argo CD tunnel on 127.0.0.1:8443 (HTTPS). Local addresses only.

The argument is a file with the certificate of the Argo CD server. No other server is accepted.
"""
import asyncio
import ssl
import sys

tls = ssl.create_default_context(cafile=sys.argv[1])


async def copy(source, target):
    try:
        while data := await source.read(65536):
            target.write(data)
            await target.drain()
    except OSError:
        pass
    finally:
        target.close()


async def serve(reader, writer):
    try:
        up_reader, up_writer = await asyncio.open_connection("127.0.0.1", 8443, ssl=tls, server_hostname="localhost")
    except OSError:
        writer.close()
        return
    await asyncio.gather(copy(reader, up_writer), copy(up_reader, writer))


async def main():
    async with await asyncio.start_server(serve, "127.0.0.1", 8081) as server:
        await server.serve_forever()


asyncio.run(main())
