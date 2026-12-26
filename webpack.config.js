const { exec } = require('child_process');
const path = require('path');
const TerserPlugin = require('terser-webpack-plugin');  // Minify JS
const CssMinimizerPlugin = require('css-minimizer-webpack-plugin');  // Minify CSS
const CopyWebpackPlugin = require('copy-webpack-plugin'); // <-- 1. IMPORT THE PLUGIN


module.exports = (env, options) => {
  const { mode = 'production' } = options;

  const rules = [
    {
      test: /\.m?js$/,
      use: [
        'html-tag-js/jsx/tag-loader.js',
        {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env'],
          },
        },
      ],
    },
    {
      test: /\.css$/,
      use: ['style-loader', 'css-loader'],
    },
    {
      test: /\.html/,  // Rule for HTML files
      use: ['html-loader'],
    },
{
  test: /\.(png|jpe?g|gif|svg)$/i,
  type: 'asset/resource',
  generator: {
    filename: 'assets/[name][ext]', // Output pattern
  },
}

  ];

  const main = {
    mode,  // Set mode dynamically (development or production)
    entry: {
      main: './src/main.js',
    },
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: '[name].js',
      chunkFilename: '[name].js',
    },
    resolve: {
      alias: {
        xhlp$: path.resolve(__dirname, '../xhlp/src/index.js'),
        'xhlp/editor$': path.resolve(__dirname, '../xhlp/src/editor/index.js'),
        'xhlp/adapters/acode$': path.resolve(__dirname, '../xhlp/src/adapters/acodeFS.js'),
        'xhlp/styles.css$': path.resolve(__dirname, '../xhlp/dist/xhlp.css'),
      },
    },
    module: {
      rules,
    },
    optimization: {
      minimize: mode === 'production',  // Enable minification only in production mode
      minimizer: [
        new TerserPlugin({
          terserOptions: {
            compress: {
              // OP1: Keep console.warn/console.error for diagnosticLogger; only drop noisy debug/log calls.
              pure_funcs: ['console.log', 'console.debug', 'console.info'],
            },
            format: {
              comments: false,  // Remove all comments
            },
          },
          extractComments: false,  // Do not extract comments to a separate file
        }),
        new CssMinimizerPlugin(),  // Minify CSS
      ],
    },
    plugins: [
      new CopyWebpackPlugin({
        patterns: [
          { 
            from: path.resolve(__dirname, 'src/clang-format.wasm'),
            to: path.resolve(__dirname, 'dist')
          }
        ]
      }),
      {
        apply: (compiler) => {
          compiler.hooks.afterDone.tap('pack-zip', () => {
            exec('node .devServer/pack-zip.js', (err, stdout, stderr) => {
              if (err) {
                console.error(err);
                return;
              }
              console.log(stdout);
            });
          });
        }
      }
    ],
  };

  return [main];
};
