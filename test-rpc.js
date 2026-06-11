import http from 'http';
const req = http.request({
  hostname: '127.0.0.1',
  port: 8545,
  path: '/',
  method: 'POST',
  headers: {'Content-Type': 'application/json'}
}, res => {
  let data = '';
  res.on('data', c => data += c);
  res.on('end', () => console.log(data));
});
req.end('{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}');